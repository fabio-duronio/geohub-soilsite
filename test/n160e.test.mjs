// (N1)60,E = C_N · N60,E (specifica approvata il 09/12/2026, claude/soilsite-n1-60e-specifica.md).
// Fonti: Skempton (1986), Géotechnique 36(3), p. 443, eq. (18): N1 = C_N · N; N60,E da Skempton (1986), p. 430, eq. (8);
// C_N da Youd & Idriss (2001), p. 300, eq. 9. Grandezza distinta da (N1)60: senza C_B, C_S, C_R (Skempton 1986, Tab. 7).
// Casi numerici interni, dichiarati tali: controllano il codice, non convalidano la formula.
import assert from "node:assert/strict";
import { n160eLetture, DICHIARAZIONE_N160E } from "../moduli/n160e.js";
import { n60eLetture } from "../moduli/n60e.js";
import { cnLetture, DICHIARAZIONE_CN } from "../moduli/cn.js";
import { CATALOGO, calcolabile } from "../catalogo/catalogo.js";
import { colonneVisibili } from "../modello/colonne.js";
import { nuovaProva, serializza, deserializza, righeCalcolate } from "../modello/prova.js";
import { datiStampa } from "../modello/stampa.js";

const uno = (x) => x.toFixed(1).replace(".", ",");
const L = (z, N, stato = "valida") => ({ z_m: z, N: stato === "valida" ? N : null, Nr: stato === "valida" ? 0 : null, stato });
// DPSH-B (β = 1,512), passo 0,20 m, E_R 60 % (N60,E = 15,12 per N = 10); strato γ = γsat = 20 kN/m³, falda non rilevata:
// σ′v0 = 20·z → 4, 50, 100, 250, 350 kPa alle letture valide (tratto di 0,20 m dopo una riga «mancante»)
const base = () => {
  const p = nuovaProva();
  Object.assign(p.strumento, { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2,
    E_R_percento: 60, E_R_origine: "misurato", E_R_motivazione: "certificato di taratura n. 1" });
  p.strati = [{ id: "1", z_da_m: 0, z_a_m: 25, natura: "sabbia", gamma_kN_m3: 20, gamma_sat_kN_m3: 20, note: "" }];
  p.falda.non_rilevata = true;
  p.letture = [L(0.2, 10), L(2.3, null, "mancante"), L(2.5, 10), L(4.8, null, "mancante"), L(5.0, 10),
    L(12.3, null, "mancante"), L(12.5, 10), L(17.3, null, "mancante"), L(17.5, 10)];
  return p;
};

// 1. valori base (§7): calcolo su valori non arrotondati, un decimale in visualizzazione
let p = base();
let r = n160eLetture(p).righe;
const n60 = n60eLetture(p).righe, cn = cnLetture(p).righe;
const valide = [0, 2, 4, 6, 8];
assert.deepEqual(valide.map((i) => r[i].valore === null ? "—" : uno(r[i].valore)), ["25,7", "21,4", "15,1", "9,6", "—"]);
for (const i of valide.slice(0, 4)) {
  assert.ok(Math.abs(r[i].valore - cn[i].valore * n60[i].valore) <= 1e-12 * r[i].valore, `riga ${i}`);
  assert.equal(r[i].motivo, null);
}
assert.ok(Math.abs(n60[0].valore - 15.12) < 5e-3);
// avviso di C_N (200 < σ′v0 ≤ 300 kPa) riportato nella cella
assert.deepEqual(valide.map((i) => r[i].avviso !== null), [false, false, false, true, false]);
assert.equal(r[6].avviso, cn[6].avviso);
// oltre 300 kPa: nessun valore, motivo di C_N
assert.equal(r[8].motivo, `C_N non calcolato: ${cn[8].motivo}`); assert.ok(r[8].motivo.includes("300 kPa"));

// 2. §3: mai 0, sempre un motivo; prima N60,E, poi C_N
for (const i of [1, 3, 5, 7]) {
  assert.equal(r[i].valore, null); assert.equal(r[i].motivo, `N60,E non calcolato: ${n60[i].motivo}`);
  assert.ok(r[i].motivo.includes("mancante"), r[i].motivo);
}
p = base(); p.strumento.E_R_percento = null; r = n160eLetture(p).righe;
assert.ok(r.every((x) => x.valore === null && x.motivo.startsWith("N60,E non calcolato: ")), JSON.stringify(r));
assert.equal(r[8].motivo, "N60,E non calcolato: E_R non dichiarato"); // precedenza su C_N (> 300 kPa)
p = base(); p.falda.non_rilevata = false; r = n160eLetture(p).righe;
assert.equal(r[0].motivo, "C_N non calcolato: σ′v0 non calcolata: falda non dichiarata");
p = base(); p.letture = [L(0.2, 10), L(0.45, 12)]; r = n160eLetture(p).righe; // Δ ≠ passo
assert.equal(r[1].valore, null); assert.ok(r[1].motivo.startsWith("N60,E non calcolato: ") && r[1].motivo.includes("passo"), r[1].motivo);
p = base(); p.letture = [L(0.2, 0)]; assert.equal(n160eLetture(p).righe[0].valore, 0); // N = 0 registrato: 0, non vuoto
assert.deepEqual(n160eLetture(nuovaProva()).righe, []);

// 3. dichiarazioni (§4)
for (const t of ["(N1)60,E in bozza", "(N1)60,E = C_N · N60,E", "Skempton 1986, eq. 18", "Youd & Idriss 2001, eq. 9",
  "Non è (N1)60", "C_B, C_S, C_R", "Tab. 7", "Non alimenta correlazioni e non è un parametro di progetto"]) {
  assert.ok(DICHIARAZIONE_N160E.includes(t), t);
}
assert.ok(DICHIARAZIONE_CN.includes("C_N in bozza: applicato solo a N60,E per (N1)60,E; non è un parametro di progetto"));
assert.ok(!DICHIARAZIONE_CN.includes("non applicato a N"));

// 4. catalogo, colonna, righe calcolate
const v = CATALOGO.N1_60_E;
assert.ok(v, "voce N1_60_E nel catalogo");
assert.equal(v.stato_fonte, "bozza"); assert.ok(calcolabile("N1_60_E")); assert.equal(v.unita, "colpi");
assert.equal(v.inclusione_documenti_ufficiali, "no"); assert.equal(v.derivazioni_automatiche, "nessuna");
assert.equal(v.avvertenza_obbligatoria, "si"); assert.equal(v.visibilita, "interfaccia_e_test_interni");
assert.ok(v.fonte.includes("Skempton 1986") && v.fonte.includes("eq. (18)") && v.fonte.includes("Youd & Idriss 2001"));
for (const id of ["N60", "N1_60", "I_D", "phi", "S_u", "moduli"]) assert.ok(!calcolabile(id), id);
p = base();
const cols = colonneVisibili(p), ids = cols.map((c) => c.id);
assert.equal(ids.indexOf("N1_60_E"), ids.indexOf("N60_E") + 1, "(N1)60,E dopo N60,E: " + ids);
assert.equal(cols.find((c) => c.id === "N1_60_E").etichetta, "(N1)60,E (bozza)");
const rc = righeCalcolate(p);
assert.ok(Math.abs(rc[4].N1_60_E - n160eLetture(p).righe[4].valore) <= 1e-12);
assert.equal(rc[4].N1_60, null); assert.equal(rc[4].N60, null);

// 5. nessun campo nuovo; mai salvato; nulla in stampa
const txt = serializza(p);
assert.ok(!txt.includes("N1_60_E") && !txt.includes("(N1)60,E"), "(N1)60,E nel file");
assert.deepEqual(deserializza(txt), p);
assert.deepEqual(Object.keys(nuovaProva().strumento).filter((k) => /N1|n160/.test(k)), []);
p.cantiere = "Esempio"; p.id = "DP1";
const t = JSON.stringify(datiStampa(p, { dataStampa: "09/12/2026" }));
for (const parola of ["(N1)60,E", "N1_60_E", "C_N", "Skempton"]) assert.ok(!t.includes(parola), `«${parola}» nella stampa`);

console.log("ok n160e");
