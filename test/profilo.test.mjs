import assert from "node:assert/strict";
import { datiProfilo } from "../modello/profilo.js";
import { nuovaProva, serializza } from "../modello/prova.js";

// Profilo N/profondità a gradini (specifica approvata il 02/12/2026): solo dati, nessuna interfaccia.
const S = (id, da, a, natura = "") => ({ id, z_da_m: da, z_a_m: a, natura, gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "" });
const L = (z, N) => (N === "P" ? { z_m: z, N: null, Nr: null, stato: "preforo" }
  : N === "R" ? { z_m: z, N: null, Nr: null, stato: "rifiuto" }
  : N === null ? { z_m: z, N: null, Nr: null, stato: "mancante" } : { z_m: z, N, Nr: 0, stato: "valida" });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);
const esempio = () => {
  const p = nuovaProva(); p.strumento.passo_m = 0.2;
  p.strati = [S("1", 0, 1.0, "limo"), S("2", 1.0, 3.0, "sabbia")];
  p.letture = [L(0.2, "P"), L(0.4, 3), L(0.6, 4), L(0.8, 5), L(1.0, "R"), L(1.4, 9), L(1.6, null), L(1.8, 11)];
  p.falda.quota_m = 2.5;
  return p;
};
const g = (d) => d.gradini.map((x) => [x.indice, x.z_inizio, x.z_fine, x.N, x.stile]);

// 1. gradini: un gradino per lettura valida, lungo il tratto, N costante; stile dallo stato di assegnazione
let p = esempio();
let d = datiProfilo(p);
assert.deepEqual(g(d), [
  [1, 0.2, 0.4, 3, "statistiche"], [2, 0.4, 0.6, 4, "statistiche"], [3, 0.6, 0.8, 5, "statistiche"],
  [5, 1.0, 1.4, 9, "statistiche"],    // dopo il rifiuto: tratto 1,0–1,4, nello strato 2
  [7, 1.6, 1.8, 11, "statistiche"],   // dopo il mancante: tratto 1,6–1,8
]);
// gradini contigui: l'inizio coincide con la fine del precedente (per il tratto di raccordo);
// dopo il rifiuto e dopo il mancante nessun raccordo: vuoto nell'intervallo non misurato
assert.deepEqual(d.gradini.map((x) => x.contiguo), [false, true, true, false, false]);
// 2. preforo: fascia da 0 al fondo del preforo
assert.deepEqual(d.preforo, { z_da: 0, z_a: 0.2 });
// 3. marcatori: rifiuto al bordo destro, mancante su N = 0
assert.deepEqual(d.marcatori, [{ indice: 4, tipo: "rifiuto", z: 1.0, N: 15 }, { indice: 6, tipo: "mancante", z: 1.6, N: 0 }]);
// 4. assi: N massimo 11 → 15; profondità massima = metro superiore a max(1,8 m; fondo strato 3,0 m)
assert.deepEqual(d.asseX, { etichetta: "N (colpi per tratto)", max: 15 });
assert.deepEqual(d.asseY, { etichetta: "Profondità z (m)", max: 3 });
// 5. strati con indice di alternanza ed etichetta; falda nel grafico
assert.deepEqual(d.strati, [
  { id: "1", z_da: 0, z_a: 1.0, etichetta: "1 – limo", alterna: 0 },
  { id: "2", z_da: 1.0, z_a: 3.0, etichetta: "2 – sabbia", alterna: 1 }]);
assert.deepEqual(d.falda, { quota: 2.5, nel_grafico: true });

// 6. scelta del geologo: «scelta» entra nelle statistiche (linea piena); «esclusa» tratteggio grigio
p.strati = [S("1", 0, 1.2, "limo"), S("2", 1.2, 3.0, "sabbia")];         // limite a 1,2 m: 1,0–1,4 a cavallo
assert.equal(datiProfilo(p).gradini[3].stile, "a_cavallo");
p.letture[5].assegnazione = "2"; assert.equal(datiProfilo(p).gradini[3].stile, "statistiche");
p.letture[5].assegnazione = "esclusa"; d = datiProfilo(p); assert.equal(d.gradini[3].stile, "esclusa");
assert.equal(d.gradini[3].N, 9); // N resta nel grafico anche se esclusa
// 7. non assegnata (fuori dagli strati): gradino a puntini
p = esempio(); p.strati = [S("1", 0, 1.0, "limo")];
d = datiProfilo(p); assert.equal(d.gradini.at(-1).stile, "non_assegnata"); assert.equal(d.gradini.at(-1).N, 11);
assert.equal(d.asseY.max, 2); // senza strato 2: metro superiore a 1,8 m

// 8. anomalie: tratto nullo e tratto non definito → nessun gradino, rombo a (N, z)
p = esempio(); p.letture = [L(0.2, "P"), L(0.2, 3), L(0.4, 4)];
d = datiProfilo(p);
assert.deepEqual(g(d), [[2, 0.2, 0.4, 4, "statistiche"]]);
assert.deepEqual(d.marcatori, [{ indice: 1, tipo: "anomalia", z: 0.2, N: 3 }]);
p.letture = [L(0.4, 3), L(0.5, "P"), L(0.7, 4)];
d = datiProfilo(p);
assert.deepEqual(d.marcatori, [{ indice: 0, tipo: "anomalia", z: 0.4, N: 3 }]);
assert.deepEqual(g(d), [[2, 0.5, 0.7, 4, "statistiche"]]);
assert.equal(d.gradini[0].contiguo, false); // nessun raccordo con una lettura senza gradino
assert.deepEqual(d.preforo, { z_da: 0, z_a: 0.5 });

// 9. passo non uniforme: altezze diverse, N non normalizzato
p = esempio(); p.strumento.passo_m = null; p.letture = [L(0.1, 2), L(0.4, 6), L(0.5, 3)];
d = datiProfilo(p);
assert.deepEqual(g(d), [[0, 0, 0.1, 2, "statistiche"], [1, 0.1, 0.4, 6, "statistiche"], [2, 0.4, 0.5, 3, "statistiche"]]);
assert.equal(d.preforo, null);

// 10. limiti degli assi: minimo 10 per N; multiplo di 5 strettamente superiore; minimo 1 m; nessuna lettura
const asse = (Ns) => { const q = nuovaProva(); q.letture = Ns.map((n, i) => L(0.2 * (i + 1), n)); return datiProfilo(q).asseX.max; };
assert.equal(asse([4]), 10); assert.equal(asse([9]), 10); assert.equal(asse([10]), 15); assert.equal(asse([14]), 15); assert.equal(asse([45]), 50);
assert.equal(asse([]), 10);
const vuota = datiProfilo(nuovaProva());
assert.deepEqual([vuota.gradini, vuota.marcatori, vuota.strati, vuota.preforo, vuota.falda, vuota.asseY.max], [[], [], [], null, null, 1]);
// solo letture non valide: rifiuto al bordo dell'asse minimo
const sr = nuovaProva(); sr.letture = [L(0.3, "R")]; assert.deepEqual(datiProfilo(sr).marcatori, [{ indice: 0, tipo: "rifiuto", z: 0.3, N: 10 }]);

// 11. strati incompleti ignorati; lacune senza fascia; alternanza sugli strati mostrati
p = esempio(); p.strati = [S("1", 0, 1.0), S("2", 1.5, 2.0), { ...S("3", 2.0, null) }];
d = datiProfilo(p);
assert.deepEqual(d.strati.map((s) => [s.id, s.z_da, s.z_a, s.etichetta, s.alterna]), [["1", 0, 1.0, "1", 0], ["2", 1.5, 2.0, "2", 1]]);

// 12. falda: assente; sotto l'asse (non nel grafico, l'asse non si allunga)
p = esempio(); p.falda.quota_m = null; assert.equal(datiProfilo(p).falda, null);
p.falda.quota_m = 7.5; d = datiProfilo(p); assert.deepEqual(d.falda, { quota: 7.5, nel_grafico: false }); assert.equal(d.asseY.max, 3);
p.falda.quota_m = 3.0; assert.equal(datiProfilo(p).falda.nel_grafico, true);

// 13. rivestimento: asse Np; Nr non entra nel grafico
p = esempio(); p.strumento.rivestimento_usato = true; p.letture[1].Nr = 40;
d = datiProfilo(p); assert.equal(d.asseX.etichetta, "Np (colpi punta per tratto)"); assert.equal(d.asseX.max, 15);

// 14. nessun dato salvato: la prova non cambia
p = esempio(); p.letture[5].assegnazione = "2";
const prima = serializza(p); datiProfilo(p); assert.equal(serializza(p), prima);
console.log("ok profilo");
