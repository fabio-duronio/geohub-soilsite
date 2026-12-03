// R_pd per lettura e per strato (specifica approvata il 02/12/2026, claude/soilsite-rpd-specifica.md).
import assert from "node:assert/strict";
import { rpdLetture, MOTIVI } from "../moduli/rpd.js";
import { statisticheRpdStrati } from "../modello/statistiche.js";
import { nuovaProva, valida, serializza, righeCalcolate } from "../modello/prova.js";
import { assegnaLetture } from "../modello/strati.js";

const close = (a, b, t = 1e-12) => assert.ok(Math.abs(a - b) <= t * Math.abs(b), `${a} ≠ ${b}`);
const S = (id, da, a) => ({ id, z_da_m: da, z_a_m: a, natura: "", gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "" });
const L = (z, N) => (N === "P" ? { z_m: z, N: null, Nr: null, stato: "preforo" }
  : N === "R" ? { z_m: z, N: null, Nr: null, stato: "rifiuto" }
  : N === null ? { z_m: z, N: null, Nr: null, stato: "mancante" } : { z_m: z, N, Nr: 0, stato: "valida" });
// esempio interno della specifica (non della norma)
const strumento = (p, passo = 0.2) => Object.assign(p.strumento, { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 20e-4,
  m_aste_per_m_kg_m: 6, lunghezza_aste_m: 1, m_incudine_guida_kg: 18, passo_m: passo });
const qdAtteso = (z, N, D) => { const n = Math.floor(z + 1e-9) + 1, mp = 6 * n * 1 + 18; const rd = 63.5 * 9.81 * 0.75 / (20e-4 * (D / N)); return (63.5 / (63.5 + mp)) * rd; };

// A. passo 0,2 m: Δ dalla riga precedente di qualunque stato
let p = nuovaProva(); strumento(p);
p.strati = [S("1", 0, 1.0), S("2", 1.0, 3.0)];
p.letture = [L(0.2, "P"), L(0.4, 10), L(0.6, 0), L(0.8, null), L(1.0, 10), L(1.2, "R"), L(1.4, 10), L(1.8, 10)];
assert.deepEqual(valida(p), []);
let r = rpdLetture(p);
const R = r.righe;
assert.deepEqual(R.map((x) => x.codice), ["preforo", "calcolata", "N0", "mancante", "calcolata", "rifiuto", "calcolata", "passo"]);
close(R[1].Delta, 0.2); assert.equal(R[1].n_aste, 1); close(R[1].mPrime, 24);     // dopo preforo: z − fondo preforo
close(R[4].Delta, 0.2); assert.equal(R[4].n_aste, 2); close(R[4].mPrime, 30);     // dopo mancante
close(R[6].Delta, 0.2, 1e-9);                                                        // dopo rifiuto
close(R[6].e, 0.02, 1e-9);
// esempio della specifica: z = 1,4 m → q_d = 7,93 MPa; r_d = 11,68 MPa
assert.equal((R[6].qd / 1e6).toFixed(2), "7.93"); assert.equal((R[6].rd / 1e6).toFixed(2), "11.68");
close(R[6].qd, qdAtteso(1.4, 10, 1.4 - 1.2));
close(R[7].Delta, 0.4); assert.equal(R[7].qd, null); assert.ok(R[7].motivo.startsWith(MOTIVI.passo), R[7].motivo);
assert.equal(R[2].motivo, "N = 0: avanzamento senza colpi");
assert.equal(R[5].motivo, "rifiuto: N non misurato");
assert.equal(R[7].motivo.startsWith("intervallo di conteggio Δ diverso dal passo dichiarato"), true);
// mai e = 0 né R_pd = 0: le righe non calcolate hanno e, r_d e q_d nulli
for (const x of R.filter((x) => x.codice !== "calcolata")) assert.deepEqual([x.e, x.rd, x.qd], [null, null, null], x.codice);
assert.ok(R.every((x) => x.qd !== 0 && x.e !== 0));
assert.ok(!r.avvisi.some((a) => a.includes("passo non dichiarato")));
// tratto unico (decisione del 03/12/2026): Δ = lunghezza del tratto di assegnaLetture per ogni riga con Δ
const T = assegnaLetture(p).righe;
for (const x of R.filter((x) => x.Delta !== null)) close(x.Delta, T[x.indice].z_fine - T[x.indice].z_inizio, 1e-9);

// B. passo non dichiarato: si calcola con Δ, con avviso; esempio z = 2,0 m → 7,45 MPa (3 aste)
p = nuovaProva(); strumento(p, null); p.letture = [L(1.8, 10), L(2.0, 10)];
r = rpdLetture(p);
assert.deepEqual(r.righe.map((x) => x.codice), ["calcolata", "calcolata"]);
close(r.righe[0].Delta, 1.8);                                                         // prima riga: z − 0
assert.equal(r.righe[1].n_aste, 3); close(r.righe[1].mPrime, 36);
assert.equal((r.righe[1].qd / 1e6).toFixed(2), "7.45");
assert.equal(r.avvisi.filter((a) => a === "passo non dichiarato: e calcolata dall'intervallo tra le righe").length, 1);

// C. tolleranza di 1 mm sul passo
p = nuovaProva(); strumento(p); p.letture = [L(0.2, 5), L(0.401, 5), L(0.6035, 5)];
r = rpdLetture(p); assert.deepEqual(r.righe.map((x) => x.codice), ["calcolata", "calcolata", "passo"]);

// D. aste intere anche a multipli esatti e con lunghezze non intere
const nAste = (z, La) => { const q = nuovaProva(); strumento(q, null); q.strumento.lunghezza_aste_m = La; q.letture = [L(z, 5)]; return rpdLetture(q).righe[0].n_aste; };
assert.equal(nAste(2.0, 1), 3); assert.equal(nAste(1.999, 1), 2); assert.equal(nAste(0.5, 1), 1); assert.equal(nAste(2.7, 0.9), 4); assert.equal(nAste(0.6, 0.6), 2);

// E. tratto nullo o non definito; z = 0
p = nuovaProva(); strumento(p); p.letture = [L(0.4, 3), L(0.5, "P"), L(0.7, 4)];
r = rpdLetture(p); assert.deepEqual(r.righe.map((x) => x.codice), ["tratto", "preforo", "calcolata"]);
close(r.righe[2].Delta, 0.2, 1e-9);
p.letture = [L(0, 3), L(0.2, 4)];
r = rpdLetture(p); assert.deepEqual(r.righe.map((x) => x.codice), ["tratto", "calcolata"]);
assert.equal(r.righe[0].motivo, "tratto nullo o non definito");

// F. dati dello strumento mancanti: nomi dei campi nel motivo; mai valori presunti
p = nuovaProva(); strumento(p); p.letture = [L(0.2, 5), L(0.4, 0)];
p.strumento.m_incudine_guida_kg = null; p.strumento.lunghezza_aste_m = null;
r = rpdLetture(p);
assert.deepEqual(r.righe.map((x) => x.codice), ["dati", "N0"]);
assert.equal(r.righe[0].motivo, "manca: lunghezza di un'asta, massa di incudine e guida");
assert.equal(r.righe[0].qd, null);
for (const [k, nome] of [["m_maglio_kg", "massa del maglio"], ["h_caduta_m", "altezza di caduta"], ["A_punta_m2", "area della punta"], ["m_aste_per_m_kg_m", "massa delle aste per metro"]]) {
  const q = structuredClone(p); strumento(q); q.strumento[k] = null; assert.equal(rpdLetture(q).righe[0].motivo, `manca: ${nome}`);
}

// G. Nr ininfluente (rivestimento)
p = nuovaProva(); strumento(p); p.strumento.rivestimento_usato = true; p.letture = [L(0.2, 5), L(0.4, 6)];
const q0 = rpdLetture(p).righe[1].qd; p.letture[1].Nr = 40; assert.equal(rpdLetture(p).righe[1].qd, q0);

// H. statistiche per strato: per lettura, poi aggrega; esclusioni per motivo; avviso N = 0
p = nuovaProva(); strumento(p);
p.strati = [S("1", 0, 1.0), S("2", 1.0, 3.0)];
p.letture = [L(0.2, "P"), L(0.4, 10), L(0.6, 0), L(0.8, null), L(1.0, 10), L(1.2, "R"), L(1.4, 10), L(1.8, 10)];
let st = statisticheRpdStrati(p);
assert.deepEqual(st.strati.map((x) => [x.id, x.n]), [["1", 2], ["2", 1]]);
close(st.strati[0].media, (qdAtteso(0.4, 10, 0.2) + qdAtteso(1.0, 10, 0.2)) / 2e6, 1e-9);
assert.deepEqual(st.esclusioni, { a_cavallo: 0, esclusa: 0, non_assegnata: 0, preforo: 1, rifiuto: 1, mancante: 1, N0: 1, passo: 1, dati: 0, tratto: 0 });
assert.equal(st.strati.reduce((t, x) => t + x.n, 0) + Object.values(st.esclusioni).reduce((t, x) => t + x, 0), p.letture.length);
assert.equal(st.strati[0].n_N0, 1); assert.equal(st.strati[1].n_N0, 0);
assert.equal(st.strati[0].avviso_N0, "1 lettura con N = 0 senza R_pd: la media non rappresenta i livelli senza resistenza");
assert.equal(st.strati[1].avviso_N0, null);
assert.equal(st.strati[0].avviso, "statistiche poco rappresentative");      // stesse soglie di N, su n di R_pd
// mai R_pd da N medio: la media per strato è la media degli R_pd per lettura (MPa)
assert.deepEqual(st.strati[1].valori.map((v) => v.toFixed(4)), [(qdAtteso(1.4, 10, 1.4 - 1.2) / 1e6).toFixed(4)]);
// a cavallo: conta come a cavallo anche se R_pd è calcolabile
p.strati = [S("1", 0, 1.3), S("2", 1.3, 3.0)];
st = statisticheRpdStrati(p); assert.equal(st.esclusioni.a_cavallo, 1);
// dati mancanti: tutte le letture valide escluse per «dati»
p.strati = [S("1", 0, 1.0), S("2", 1.0, 3.0)]; p.strumento.m_maglio_kg = null;
st = statisticheRpdStrati(p); assert.equal(st.esclusioni.dati, 3); assert.equal(st.esclusioni.N0, 1);

// I. righe calcolate: colonna R_pd (MPa) riempita a runtime; nulla salvato
p.strumento.m_maglio_kg = 63.5;
const prima = serializza(p);
rpdLetture(p); statisticheRpdStrati(p);
const rc = righeCalcolate(p);
assert.equal(rc[6].R_pd.toFixed(2), "7.93"); assert.equal(rc[2].R_pd, null); assert.equal(rc[0].R_pd, null);
assert.equal(serializza(p), prima);
for (const k of ["R_pd", "Delta", "mPrime", "\"e\"", "qd", "rd"]) assert.ok(!prima.includes(k.startsWith("\"") ? k : `"${k}"`), k);
console.log("ok rpd-letture");
