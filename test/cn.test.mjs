// Fattore C_N per la tensione verticale efficace (specifica approvata il 09/12/2026, claude/soilsite-n1-specifica.md).
// Fonte operativa: Youd, Idriss et al. (2001), J. Geotech. Geoenviron. Eng. 127(10), 817–833, p. 820, eq. 9 (Liao & Whitman 1986a: citazione indiretta):
// C_N = min((p_a/σ′v0)^0,5; 1,7), p_a = 100 kPa; avviso per 200 < σ′v0 ≤ 300 kPa; nessun valore oltre 300 kPa.
// Casi numerici interni, dichiarati tali: controllano il codice, non convalidano la formula.
import assert from "node:assert/strict";
import { calcolaCN, cnLetture, CN_MAX, PA_KPA, SOGLIA_AVVISO_KPA, SOGLIA_BLOCCO_KPA } from "../moduli/cn.js";
import { CATALOGO, calcolabile } from "../catalogo/catalogo.js";
import { colonneVisibili } from "../modello/colonne.js";
import { nuovaProva, serializza, deserializza, righeCalcolate } from "../modello/prova.js";
import { datiStampa } from "../modello/stampa.js";

const close = (a, b, t = 5e-4) => assert.ok(a !== null && Math.abs(a - b) <= t, `${a} ≠ ${b}`);

// 1. costanti
assert.equal(CN_MAX, 1.7); assert.equal(PA_KPA, 100); assert.equal(SOGLIA_AVVISO_KPA, 200); assert.equal(SOGLIA_BLOCCO_KPA, 300);

// 2. casi della specifica (§5), funzione per valore singolo
const casi = [[20, 1.7, false], [50, 1.414, false], [100, 1.0, false], [200, 0.707, false], [250, 0.632, true], [300, 0.577, true]];
for (const [s, atteso, avviso] of casi) {
  const r = calcolaCN(s);
  close(r.valore, atteso); assert.equal(r.motivo, null, `σ′v0 = ${s}`);
  assert.equal(r.avviso !== null, avviso, `avviso a σ′v0 = ${s}: ${r.avviso}`);
}
for (const s of [0.5, 10, 34.6, 34.7, 77, 199.999, 200.001, 299.999]) close(calcolaCN(s).valore, Math.min(Math.sqrt(100 / s), 1.7), 1e-12);
assert.ok(calcolaCN(200.001).avviso.includes("200 kPa") && calcolaCN(200.001).avviso.includes("Youd, Idriss et al. 2001, p. 820"));
assert.equal(calcolaCN(200).avviso, null); // 200 kPa esatti: nessun avviso
let r = calcolaCN(350);
assert.equal(r.valore, null); assert.equal(r.avviso, null);
assert.ok(r.motivo.includes("300 kPa") && r.motivo.includes("eq. 9") && r.motivo.includes("Youd, Idriss et al. 2001, p. 821"), r.motivo);
assert.equal(calcolaCN(300.0001).valore, null);
// mai valori sopra il tetto
for (let s = 0.01; s <= 300; s += 0.37) assert.ok(calcolaCN(s).valore <= 1.7, `σ′v0 = ${s}`);

// 3. §3: mai 0, sempre un motivo
for (const [s, motivo] of [[0, "σ′v0 nulla o negativa"], [-5, "σ′v0 nulla o negativa"], [NaN, "σ′v0 non valida"],
  ["100", "σ′v0 non valida"], [Infinity, "σ′v0 non valida"]]) {
  r = calcolaCN(s); assert.equal(r.valore, null, String(s)); assert.equal(r.motivo, motivo, String(s));
}
assert.equal(calcolaCN(null).valore, null); assert.ok(calcolaCN(null).motivo);

// 4. per lettura, con le tensioni della v0.2: un solo strato γ = γsat = 20 kN/m³, falda non rilevata → σ′v0 = 20·z
const S = (id, da, a, g, gs) => ({ id, z_da_m: da, z_a_m: a, natura: "", gamma_kN_m3: g, gamma_sat_kN_m3: gs, note: "" });
const L = (z, stato = "valida") => ({ z_m: z, N: stato === "valida" ? 5 : null, Nr: stato === "valida" ? 0 : null, stato });
const base = () => { const p = nuovaProva(); p.strati = [S("1", 0, 20, 20, 20)]; p.falda.non_rilevata = true; return p; };
let p = base();
p.letture = [L(1), L(2.5, "preforo"), L(5, "rifiuto"), L(10, "mancante"), L(12.5), L(15), L(17.5)];
let cl = cnLetture(p).righe;
assert.equal(cl.length, 7);
[1.7, 1.414, 1.0, 0.707, 0.632, 0.577].forEach((v, i) => close(cl[i].valore, v)); // indipendente da stato e N
assert.deepEqual(cl.map((x) => x.avviso !== null), [false, false, false, false, true, true, false]);
assert.equal(cl[6].valore, null); assert.ok(cl[6].motivo.includes("300 kPa"));
// falda non dichiarata: nessun valore
p = base(); p.falda.non_rilevata = false; p.letture = [L(1), L(2)];
cl = cnLetture(p).righe;
assert.ok(cl.every((x) => x.valore === null && x.motivo === "σ′v0 non calcolata: falda non dichiarata"), JSON.stringify(cl));
// errori γ: motivo delle tensioni
p = base(); p.strati = [S("1", 0, 20, 20, 9)]; p.letture = [L(1)];
r = cnLetture(p).righe[0];
assert.equal(r.valore, null); assert.ok(r.motivo.startsWith("σ′v0 non calcolata: ") && r.motivo.includes("pesi di volume"), r.motivo);
// oltre l'ultimo strato: motivo delle tensioni
p = base(); p.letture = [L(25)];
r = cnLetture(p).righe[0]; assert.equal(r.valore, null); assert.ok(r.motivo.startsWith("σ′v0 non calcolata: "), r.motivo);
// falda a 1 m: σ′v0 = 20·z − 9,81·(z − 1)
p = base(); p.falda.non_rilevata = false; p.falda.quota_m = 1; p.letture = [L(5)];
close(cnLetture(p).righe[0].valore, Math.sqrt(100 / (100 - 9.81 * 4)), 1e-12);
assert.deepEqual(cnLetture(nuovaProva()).righe, []);

// 5. dichiarazione: sostituita dalla dichiarazione unica (v0.4, 10/12/2026), controllata in test/bozze.test.mjs

// 6. catalogo, colonna e righe calcolate
const v = CATALOGO.C_N;
assert.ok(v, "voce C_N nel catalogo");
assert.equal(v.stato_fonte, "calcolabile_con_avvertenza"); assert.ok(calcolabile("C_N"));
assert.equal(v.inclusione_documenti_ufficiali, "no"); assert.equal(v.derivazioni_automatiche, "nessuna");
assert.equal(v.avvertenza_obbligatoria, "si"); assert.equal(v.visibilita, "interfaccia_e_test_interni");
assert.ok(v.fonte.includes("Youd, Idriss et al. 2001") && v.fonte.includes("eq. 9"));
for (const id of ["N60", "N1_60"]) assert.ok(!calcolabile(id), id); // M (moduli) calcolabile in bozza dalla v1.0
p = base(); p.letture = [L(5)];
const ids = colonneVisibili(p).map((c) => c.id);
assert.equal(ids.indexOf("C_N"), ids.indexOf("sigma_v0_eff") + 1, "C_N dopo σ′v0: " + ids);
assert.equal(colonneVisibili(p).find((c) => c.id === "C_N").etichetta, "C_N");
const rc = righeCalcolate(p);
close(rc[0].C_N, 1.0); assert.equal(rc[0].N1_60, null);

// 7. mai salvato nel JSON, assente dalla stampa
const txt = serializza(p);
assert.ok(!txt.includes("C_N") && !txt.includes("\"cn"), "C_N nel file");
assert.deepEqual(deserializza(txt), p);
p.cantiere = "Esempio"; p.id = "DP1";
const testoBase = (d) => JSON.stringify({ ...d, sezioni: d.sezioni.filter((s) => !s.differenze).map(({ dichiarazioni, ...s }) => s) }); // v1.0.4: rapporto base, senza parametri, differenze e dichiarazioni di R_pd e β
const t = testoBase(datiStampa(p, { dataStampa: "09/12/2026", parametri: false }));
for (const parola of ["C_N", "Youd", "Liao"]) assert.ok(!t.includes(parola), `«${parola}» nella stampa`);

console.log("ok cn");
