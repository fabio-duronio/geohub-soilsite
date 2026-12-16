import assert from "node:assert/strict";
import { nuovaProva, valida, righeCalcolate, serializza, deserializza } from "../modello/prova.js";
import { colonneVisibili, COLONNE } from "../modello/colonne.js";
import { CATALOGO } from "../catalogo/catalogo.js";

const p = nuovaProva();
assert.deepEqual(valida(p), []);
p.strumento.m_maglio_kg = 63.5; p.strumento.h_caduta_m = 0.75; p.strumento.passo_m = 0.2;
p.letture = [
  { z_m: 0.2, N: null, Nr: null, stato: "preforo" }, { z_m: 0.4, N: 3, Nr: 0, stato: "valida" },
  { z_m: 0.6, N: 5, Nr: 0, stato: "valida" }, { z_m: 0.8, N: null, Nr: null, stato: "mancante" },
];
p.strati = [{ id: "A", z_da_m: 0, z_a_m: 1, natura: "", gamma_kN_m3: 18, gamma_sat_kN_m3: null, note: "" }];
p.falda.quota_m = 2.5;
assert.deepEqual(valida(p), []);

// il file contiene solo input: nessuna colonna derivata salvata
const t = serializza(p);
for (const k of ["N60", "N1_60", "R_pd", "N_SPT_eq", "C_N", "N60_E", "N1_60_E", "phi"]) assert.ok(!t.includes(`"${k}"`), k);
assert.deepEqual(deserializza(t), p);

// struttura pronta: tutte le colonne esistono, vuote
const righe = righeCalcolate(p);
for (const c of COLONNE) assert.ok(c.id in righe[0], c.id);
assert.ok(righe.every((r) => r.N60 === null && r.R_pd === null));

// v0.2: misure, tensioni verticali (08/12/2026), R_pd (bozza) e N_SPT,eq (bozza, 08/12/2026); v0.4.2: φ′, c_u, E′ (bozza)
assert.deepEqual(colonneVisibili(p).map((c) => c.id), ["z", "N", "sigma_v0", "u0", "sigma_v0_eff", "C_N", "R_pd", "N_SPT_eq", "N60_E", "N1_60_E", "I_D", "phi", "S_u", "E_ds", "moduli"]);
// Nr compare solo con rivestimento dichiarato; senza rivestimento deve essere 0
const r = structuredClone(p); r.strumento.rivestimento_usato = true; r.strumento.H_rivestimento_m = 0.5;
assert.deepEqual(colonneVisibili(r).map((c) => c.id), ["z", "N", "Nr", "sigma_v0", "u0", "sigma_v0_eff", "C_N", "R_pd", "N_SPT_eq", "N60_E", "N1_60_E", "I_D", "phi", "S_u", "E_ds", "moduli"]);
r.letture[1].Nr = 7; r.letture[2].Nr = 9; assert.deepEqual(valida(r), []);
const n = structuredClone(p); n.letture[1].Nr = 4; assert.ok(valida(n).some((e) => e.includes("Nr deve essere 0")));
assert.equal(CATALOGO.R_pd.inclusione_documenti_ufficiali, "si"); // v1.0.4: R_pd nel rapporto

// errori
const bad = structuredClone(p);
bad.letture[2].z_m = 0.3; assert.ok(valida(bad).some((e) => e.includes("non crescente")));
bad.letture[1].N = null; assert.ok(valida(bad).some((e) => e.includes("N da inserire"))); // B02 (08/12/2026): N vuoto = da inserire
bad.letture[1].N = 2.5; assert.ok(valida(bad).some((e) => e.includes("N non valido")));
const b2 = structuredClone(p); b2.strati.push({ ...p.strati[0], id: "B", z_da_m: 0.5, z_a_m: 2 });
assert.ok(valida(b2).some((e) => e.includes("sovrapposto")));
const b3 = structuredClone(p); b3.strumento.m_maglio_kg = -1; assert.ok(valida(b3).length);
// tipi di primo livello errati: errori leggibili, nessuna eccezione
const tipo = (modifica) => { const q = structuredClone(p); modifica(q); return () => deserializza(JSON.stringify(q)); };
for (const [modifica, testo] of [
  [(q) => { q.letture = "x"; }, "letture: deve essere un elenco"], [(q) => { q.strati = {}; }, "strati: deve essere un elenco"],
  [(q) => { q.letture = [null]; }, "letture[0]: deve essere un oggetto"], [(q) => { q.strati = [5]; }, "strati[0]: deve essere un oggetto"],
  [(q) => { q.strumento = []; }, "strumento: deve essere un oggetto"], [(q) => { q.falda = "no"; }, "falda: deve essere un oggetto"],
  [(q) => { q.impostazioni_statistiche = 3; }, "impostazioni_statistiche: deve essere un oggetto"],
]) assert.throws(tipo(modifica), (e) => e.message === "File non valido: " + testo, testo);
for (const j of ["null", "[]", "3"]) assert.throws(() => deserializza(j), { message: "File non valido: la prova deve essere un oggetto JSON" }, j);
console.log("ok modello");
