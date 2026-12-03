import assert from "node:assert/strict";
import { assegnaLetture, eliminaStrato, nuovoIdStrato } from "../modello/strati.js";
import { nuovaProva, valida, serializza, deserializza } from "../modello/prova.js";

const S = (id, da, a, natura = "") => ({ id, z_da_m: da, z_a_m: a, natura, gamma_kN_m3: 18, gamma_sat_kN_m3: 20, note: "" });
const L = (z, N) => (N === "P" ? { z_m: z, N: null, Nr: null, stato: "preforo" }
  : N === "R" ? { z_m: z, N: null, Nr: null, stato: "rifiuto" }
  : N === null ? { z_m: z, N: null, Nr: null, stato: "mancante" } : { z_m: z, N, Nr: 0, stato: "valida" });
const base = () => { const p = nuovaProva(); p.strumento.passo_m = 0.2; return p; };
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);
const avviso = (r, testo) => assert.ok(r.avvisi.some((a) => a.includes(testo)), JSON.stringify(r.avvisi));
const nessunAvviso = (r, testo) => assert.ok(!r.avvisi.some((a) => a.includes(testo)), JSON.stringify(r.avvisi));

// Tratto = (riga precedente di qualunque stato, z]; la prima riga parte dal fondo del preforo, o da 0 senza preforo (decisione del 03/12/2026)
let p = base();
p.strati = [S("1", 0, 1.0, "limo"), S("2", 1.0, 3.0, "sabbia")];
p.letture = [L(0.2, "P"), L(0.4, 3), L(0.6, 4), L(0.8, 5), L(1.0, "R"), L(1.4, 9), L(1.6, null), L(1.8, 11)];
let r = assegnaLetture(p);
const R = r.righe;
// preforo, rifiuto e mancante non si assegnano
for (const i of [0, 4, 6]) { assert.equal(R[i].stato_assegnazione, "non_applicabile"); assert.equal(R[i].strato, null); }
// preforo fino a 0,2 m, prima lettura a 0,4 m: tratto 0,2–0,4 m, nello strato 1, coerente con il passo
close(R[1].z_inizio, 0.2); close(R[1].z_fine, 0.4); assert.equal(R[1].stato_assegnazione, "assegnata"); assert.equal(R[1].strato, "1");
nessunAvviso(r, "Lettura a 0,4 m");
// tratto interamente dentro uno strato (fine sul limite compresa)
assert.equal(R[3].strato, "1"); close(R[3].z_inizio, 0.6);
// dopo il rifiuto: tratto 1,0–1,4 dalla profondità del rifiuto, interamente nello strato 2
close(R[5].z_inizio, 1.0); close(R[5].z_fine, 1.4);
assert.equal(R[5].stato_assegnazione, "assegnata"); assert.equal(R[5].strato, "2");
nessunAvviso(r, "fuori dalle statistiche");
// dopo il mancante: tratto 1,6–1,8, nello strato 2, coerente con il passo
close(R[7].z_inizio, 1.6); assert.equal(R[7].strato, "2");
nessunAvviso(r, "Lettura a 1,8 m");
// controllo di coerenza con il passo: tratti diversi dal passo segnalati, non bloccanti (1,0–1,4 m)
avviso(r, "Lettura a 1,4 m: tratto 1,0–1,4 m diverso dal passo");
nessunAvviso(r, "passo non dichiarato");

// primo tratto: casi della decisione del 02/12
// nessun preforo, prima lettura a 0,2 m: tratto 0–0,2 m
p = base(); p.strati = [S("1", 0, 2)]; p.letture = [L(0.2, 3), L(0.4, 4)];
r = assegnaLetture(p); close(r.righe[0].z_inizio, 0); close(r.righe[0].z_fine, 0.2); assert.equal(r.righe[0].strato, "1");
assert.deepEqual(r.avvisi, []);
// preforo fino a 0,2 m e prima lettura a 0,2 m: tratto di lunghezza nulla, anomalia segnalata
// (profondità uguali: il modello segnala anche l'errore «non crescente»; qui si prova il solo calcolo del tratto)
p = base(); p.strati = [S("1", 0, 2)]; p.letture = [L(0.2, "P"), L(0.2, 3), L(0.4, 4)];
r = assegnaLetture(p); close(r.righe[1].z_inizio, 0.2); close(r.righe[1].z_fine, 0.2);
// lunghezza nulla: mai nelle statistiche → non assegnata, senza strato
avviso(r, "lunghezza nulla"); assert.equal(r.righe[1].stato_assegnazione, "non_assegnata"); assert.equal(r.righe[1].strato, null);
// preforo fino a 0,5 m e prima lettura a 0,4 m: anomalia, tratto non definito, lettura non assegnata
p = base(); p.strati = [S("1", 0, 2)]; p.letture = [L(0.4, 3), L(0.5, "P"), L(0.7, 4)];
assert.deepEqual(valida(p), []);
r = assegnaLetture(p);
avviso(r, "sopra il fondo del preforo"); avviso(r, "preforo più profondo della prima lettura");
assert.equal(r.righe[0].stato_assegnazione, "non_assegnata"); assert.equal(r.righe[0].z_inizio, null);
// la lettura successiva riparte dalla riga precedente, il preforo (0,5–0,7 m)
close(r.righe[2].z_inizio, 0.5); assert.equal(r.righe[2].strato, "1");

// limite a 1,2 m: la lettura a 1,4 m (tratto 1,0–1,4 m) è a cavallo
p = base();
p.strati = [S("1", 0, 1.2, "limo"), S("2", 1.2, 3.0, "sabbia")];
p.letture = [L(0.2, "P"), L(0.4, 3), L(0.6, 4), L(0.8, 5), L(1.0, "R"), L(1.4, 9), L(1.6, null), L(1.8, 11)];
r = assegnaLetture(p);
assert.equal(r.righe[5].stato_assegnazione, "a_cavallo"); assert.equal(r.righe[5].strato, null);
assert.deepEqual(r.righe[5].opzioni, [{ id: "1", posizione: "sopra" }, { id: "2", posizione: "sotto" }]);
avviso(r, "Lettura a 1,4 m: tratto 1,0–1,4 m a cavallo"); avviso(r, "fuori dalle statistiche");

// scelta del geologo: dato dichiarato, salvato nella lettura
p.letture[5].assegnazione = "2";
assert.deepEqual(valida(p), []);
r = assegnaLetture(p);
assert.equal(r.righe[5].stato_assegnazione, "scelta"); assert.equal(r.righe[5].strato, "2");
nessunAvviso(r, "fuori dalle statistiche");
p.letture[5].assegnazione = "esclusa";
r = assegnaLetture(p); assert.equal(r.righe[5].stato_assegnazione, "esclusa"); assert.equal(r.righe[5].strato, null);
// la scelta si salva nel file; l'assegnazione automatica no
const t = serializza(p);
assert.ok(t.includes('"assegnazione": "esclusa"'));
for (const k of ["stato_assegnazione", "z_inizio", "opzioni"]) assert.ok(!t.includes(k), k);
assert.deepEqual(deserializza(t), p);

// eliminazione di uno strato: le scelte che lo indicavano tornano a null
p.letture[5].assegnazione = "2";
const q = structuredClone(p);
assert.equal(eliminaStrato(q, "2"), 1);
assert.equal(q.strati.length, 1); assert.equal(q.letture[5].assegnazione, null);
assert.deepEqual(valida(q), []);
// la lettura a 1,4 m ora è in parte fuori dagli strati: a cavallo con il solo strato 1; 1,8 m non assegnata
r = assegnaLetture(q);
assert.equal(r.righe[5].stato_assegnazione, "a_cavallo"); assert.deepEqual(r.righe[5].opzioni.map((o) => o.id), ["1"]);
assert.equal(r.righe[7].stato_assegnazione, "non_assegnata"); avviso(r, "non assegnata");
// eliminare uno strato non indicato da nessuna scelta: nessuna modifica alle letture
const q2 = structuredClone(p); assert.equal(eliminaStrato(q2, "1"), 0); assert.equal(q2.letture[5].assegnazione, "2");

// scelta non più valida (strato non tra le opzioni) = come null, con avviso
const q3 = structuredClone(p); q3.strati.push(S("3", 3.0, 4.0)); q3.letture[5].assegnazione = "3";
r = assegnaLetture(q3); assert.equal(r.righe[5].stato_assegnazione, "a_cavallo"); avviso(r, "non più valida");

// lacuna tra strati: avviso, non errore; lettura nella lacuna non assegnata
p = base();
p.strati = [S("1", 0, 1.0), S("2", 1.5, 3.0)];
p.letture = [L(0.2, 1), L(0.4, 2), L(0.6, 2), L(0.8, 2), L(1.0, 2), L(1.2, 3), L(1.4, 3), L(1.6, 4)];
assert.deepEqual(valida(p), []);
r = assegnaLetture(p);
avviso(r, "lacuna"); avviso(r, "1,0"); avviso(r, "1,5");
assert.equal(r.righe[5].stato_assegnazione, "non_assegnata"); assert.equal(r.righe[6].stato_assegnazione, "non_assegnata");
// 1,4–1,6: in parte nella lacuna, in parte nello strato 2 → a cavallo, opzione solo strato 2
assert.equal(r.righe[7].stato_assegnazione, "a_cavallo"); assert.deepEqual(r.righe[7].opzioni, [{ id: "2", posizione: "sotto" }]);

// lettura sotto l'ultimo strato: non assegnata
p = base(); p.strati = [S("1", 0, 0.5)]; p.letture = [L(0.2, 1), L(0.4, 2), L(1.0, 3)];
r = assegnaLetture(p); assert.equal(r.righe[2].stato_assegnazione, "a_cavallo");
p.letture.push(L(1.2, 4)); r = assegnaLetture(p); assert.equal(r.righe[3].stato_assegnazione, "non_assegnata");

// passo non dichiarato: avviso, ma l'assegnazione usa comunque il tratto tra letture valide
p = base(); p.strumento.passo_m = null;
p.strati = [S("1", 0, 0.5), S("2", 0.5, 2)];
p.letture = [L(0.3, 2), L(0.6, 4), L(0.9, 5)];
r = assegnaLetture(p);
avviso(r, "passo non dichiarato"); nessunAvviso(r, "diverso dal passo");
assert.equal(r.righe[0].strato, "1"); assert.equal(r.righe[1].stato_assegnazione, "a_cavallo"); assert.equal(r.righe[2].strato, "2");

// nessuno strato: nessun avviso sulle letture non assegnate ripetuto per ogni riga, un solo avviso
p = base(); p.letture = [L(0.2, 1), L(0.4, 2)];
r = assegnaLetture(p); assert.ok(r.righe.every((x) => x.stato_assegnazione === "non_assegnata"));
assert.equal(r.avvisi.filter((a) => a.includes("nessuno strato")).length, 1);

// strati non ancora completi (in inserimento) ignorati senza errori
p = base(); p.strati = [S("1", 0, 1), { ...S("2", 1, null) }]; p.letture = [L(0.2, 1), L(1.2, 2)];
// tratto 0,2–1,2: in parte nello strato 1, in parte sotto (strato 2 incompleto, ignorato) → a cavallo con il solo strato 1
r = assegnaLetture(p); assert.equal(r.righe[0].strato, "1"); assert.equal(r.righe[1].stato_assegnazione, "a_cavallo");
assert.deepEqual(r.righe[1].opzioni, [{ id: "1", posizione: "sopra" }]);

// controlli del modello su `assegnazione`
p = base(); p.strati = [S("1", 0, 1)]; p.letture = [L(0.2, 1), L(0.4, "R")];
p.letture[0].assegnazione = "9"; assert.ok(valida(p).some((e) => e.includes("assegnazione")));
p.letture[0].assegnazione = "esclusa"; assert.deepEqual(valida(p), []);
p.letture[1].assegnazione = "1"; assert.ok(valida(p).some((e) => e.includes("assegnazione")));
p.letture[1].assegnazione = null; assert.deepEqual(valida(p), []);
// id degli strati unici; nuovo id senza duplicati dopo un'eliminazione
p.strati = [S("1", 0, 1), S("1", 1, 2)]; assert.ok(valida(p).some((e) => e.includes("id")));
assert.equal(nuovoIdStrato([S("1", 0, 1), S("3", 1, 2)]), "4"); assert.equal(nuovoIdStrato([]), "1");
console.log("ok strati");
