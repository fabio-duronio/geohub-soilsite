import assert from "node:assert/strict";
import { calcolaDescrittive, istogramma, statisticheStrati, SOGLIE_PREDEFINITE } from "../modello/statistiche.js";
import { nuovaProva, valida, serializza, deserializza } from "../modello/prova.js";

const close = (a, b) => assert.ok(Math.abs(a - b) <= 1e-12 * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);
const S = (id, da, a, natura = "") => ({ id, z_da_m: da, z_a_m: a, natura, gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "" });
const L = (z, N, stato = "valida") => ({ z_m: z, N: stato === "valida" ? N : null, Nr: stato === "valida" ? 0 : null, stato });

// grandezze descrittive: n = 0, 1, 2; mediana con n dispari e pari; s con divisore n − 1
let d = calcolaDescrittive([]);
assert.deepEqual(d, { n: 0, media: null, mediana: null, s: null, min: null, max: null });
d = calcolaDescrittive([7]);
assert.deepEqual(d, { n: 1, media: 7, mediana: 7, s: null, min: 7, max: 7 });
d = calcolaDescrittive([3, 6]);
close(d.media, 4.5); close(d.mediana, 4.5); close(d.s, Math.sqrt(4.5)); assert.equal(d.min, 3); assert.equal(d.max, 6);
d = calcolaDescrittive([5, 1, 9]);                       // dispari: valore centrale dopo l'ordinamento
close(d.mediana, 5); close(d.media, 5); close(d.s, 4);
d = calcolaDescrittive([4, 1, 10, 7]);                   // pari: media dei due centrali (4 e 7)
close(d.mediana, 5.5); close(d.media, 5.5); close(d.s, Math.sqrt(15));
d = calcolaDescrittive([2, 2, 2]); close(d.s, 0);

// istogramma: classi di ampiezza 1 se max ≤ 30, di ampiezza 5 se max > 30; ampiezza sempre dichiarata
let h = istogramma([3, 5, 5, 7]);
assert.equal(h.ampiezza, 1);
assert.deepEqual(h.classi.map((c) => [c.da, c.a, c.conteggio]), [[3, 3, 1], [4, 4, 0], [5, 5, 2], [6, 6, 0], [7, 7, 1]]);
h = istogramma([30, 28]); assert.equal(h.ampiezza, 1); assert.equal(h.classi.length, 3);
h = istogramma([12, 31, 44, 40]);
assert.equal(h.ampiezza, 5);
assert.deepEqual(h.classi.map((c) => [c.da, c.a, c.conteggio]), [[10, 14, 1], [15, 19, 0], [20, 24, 0], [25, 29, 0], [30, 34, 1], [35, 39, 0], [40, 44, 2]]);
assert.equal(h.classi.reduce((t, c) => t + c.conteggio, 0), 4); // nessuna lettura persa
assert.equal(istogramma([]), null);

// statistiche per strato: solo letture «assegnata» o «scelta»; esclusioni contate per motivo
const p = nuovaProva(); p.strumento.passo_m = 0.2;
p.strati = [S("1", 0, 1.0, "limo"), S("2", 1.0, 2.0, "sabbia"), S("3", 2.5, 3.0, "ghiaia")];
p.letture = [
  L(0.2, null, "preforo"), L(0.4, 3), L(0.6, 4), L(0.8, 5),          // strato 1: 3, 4, 5
  L(1.0, null, "rifiuto"), L(1.4, 9),                                    // dopo il rifiuto: 1,0–1,4 → strato 2
  L(1.6, 10), L(1.8, 12), L(2.0, null, "mancante"),                      // strato 2: 9, 10, 12
  L(2.2, 14),        // dopo il mancante: tratto 2,0–2,2, nella lacuna 2,0–2,5 → non assegnata
  L(2.4, 15),        // 2,2–2,4 tutto nella lacuna → non assegnata
  L(2.6, 20), L(2.8, 21),                                                // 2,4–2,6 a cavallo (lacuna + strato 3); 2,8 → strato 3
];
let st = statisticheStrati(p);
assert.deepEqual(st.soglie, SOGLIE_PREDEFINITE);
assert.deepEqual(st.strati.map((x) => [x.id, x.n]), [["1", 3], ["2", 3], ["3", 1]]);
assert.deepEqual(st.strati[1].valori, [9, 10, 12]);
assert.deepEqual(st.strati[0].valori, [3, 4, 5]);
close(st.strati[0].media, 4); close(st.strati[0].s, 1);
assert.equal(st.strati[2].s, null);
assert.deepEqual(st.esclusioni, { a_cavallo: 1, esclusa: 0, non_assegnata: 2, preforo: 1, rifiuto: 1, mancante: 1 });
// tutte le letture contate una sola volta
const usate = st.strati.reduce((t, x) => t + x.n, 0), escluse = Object.values(st.esclusioni).reduce((t, x) => t + x, 0);
assert.equal(usate + escluse, p.letture.length);

// scelta del geologo: la lettura a cavallo entra nello strato scelto; «esclusa» resta fuori
p.letture[11].assegnazione = "3";                                        // 2,4–2,6 a cavallo (lacuna + strato 3)
st = statisticheStrati(p);
assert.deepEqual(st.strati[2].valori, [20, 21]);
assert.deepEqual(st.esclusioni, { a_cavallo: 0, esclusa: 0, non_assegnata: 2, preforo: 1, rifiuto: 1, mancante: 1 });
p.letture[11].assegnazione = "esclusa";
st = statisticheStrati(p);
assert.deepEqual(st.strati[2].valori, [21]);
assert.deepEqual(st.esclusioni, { a_cavallo: 0, esclusa: 1, non_assegnata: 2, preforo: 1, rifiuto: 1, mancante: 1 });

// tratto di lunghezza nulla o non definito: mai nelle statistiche
const q = nuovaProva(); q.strati = [S("1", 0, 2)];
q.letture = [L(0.4, 3), L(0.5, null, "preforo"), L(0.7, 4)];     // preforo più profondo della prima lettura
st = statisticheStrati(q);
assert.deepEqual(st.strati[0].valori, [4]); assert.equal(st.esclusioni.non_assegnata, 1);
q.letture = [L(0.2, null, "preforo"), L(0.2, 3), L(0.4, 4)];     // lunghezza nulla
st = statisticheStrati(q); assert.deepEqual(st.strati[0].valori, [4]); assert.equal(st.esclusioni.non_assegnata, 1);

// soglie: n = 0 nessuna lettura; n < 5; 5 ≤ n < 10; n ≥ 10
const avv = (n, soglie) => {
  const r = nuovaProva(); r.strati = [S("1", 0, 100)];
  r.letture = Array.from({ length: n }, (_, i) => L(0.2 * (i + 1), 5));
  if (soglie) r.impostazioni_statistiche = soglie;
  return statisticheStrati(r).strati[0].avviso;
};
assert.equal(avv(0), "nessuna lettura assegnata");
assert.equal(avv(1), "statistiche poco rappresentative");
assert.equal(avv(4), "statistiche poco rappresentative");
assert.equal(avv(5), "numero di letture limitato");
assert.equal(avv(9), "numero di letture limitato");
assert.equal(avv(10), null);
// soglie modificate (dato dichiarato): 3 e 6
const s36 = { soglia_poco_rappresentative: 3, soglia_limitato: 6 };
assert.equal(avv(2, s36), "statistiche poco rappresentative");
assert.equal(avv(3, s36), "numero di letture limitato");
assert.equal(avv(6, s36), null);

// soglie salvate nel file come dato dichiarato; risultati mai salvati; file senza soglie = predefinite
const f = nuovaProva();
assert.deepEqual(f.impostazioni_statistiche, SOGLIE_PREDEFINITE);
f.impostazioni_statistiche = { ...s36 };
const t = serializza(f);
assert.ok(t.includes('"soglia_limitato": 6'));
for (const k of ["media", "mediana", "istogramma", "esclusioni"]) assert.ok(!t.includes(`"${k}"`), k);
assert.deepEqual(deserializza(t), f);
const vecchio = nuovaProva(); delete vecchio.impostazioni_statistiche;
assert.deepEqual(valida(vecchio), []);
assert.deepEqual(statisticheStrati(vecchio).soglie, SOGLIE_PREDEFINITE);
// soglie non valide: interi ≥ 1 e prima soglia ≤ seconda
for (const bad of [{ soglia_poco_rappresentative: 0, soglia_limitato: 10 }, { soglia_poco_rappresentative: 5.5, soglia_limitato: 10 },
  { soglia_poco_rappresentative: 8, soglia_limitato: 6 }, { soglia_poco_rappresentative: 5 }]) {
  const b = nuovaProva(); b.impostazioni_statistiche = bad; assert.ok(valida(b).some((e) => e.includes("soglia")), JSON.stringify(bad));
}
console.log("ok statistiche");
