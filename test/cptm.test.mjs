// CPT a punta meccanica (CPTM), v0.5.0 – specifica approvata il 12/12/2026 (claude/soilsite-v050-cpt-specifica.md, D1–D3).
// I numeri attesi sono calcolati a mano dalle definizioni: R_f = f_s / q_c × 100 (ASTM D3441-98, §3.1.7);
// 1 kg/cm² = 98,0665 kPa. Nessun valore è ricavato da una correlazione.
import assert from "node:assert/strict";
import { nuovaProva, valida, serializza, deserializza, VERSIONE_SCHEMA } from "../modello/prova.js";
import { nuovaProvaCptm, validaCptm, rf, righeCptm, avvisiCptm, statisticheCptm, UNITA_KPA, DICHIARAZIONE_CPTM, VERSIONE_SCHEMA_CPTM }
  from "../modello/cptm.js";
import { datiStampa, DICITURA } from "../modello/stampa.js";
import { CATALOGO, calcolabile } from "../catalogo/catalogo.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const vicino = (a, b, tol, m) => ok(typeof a === "number" && Math.abs(a - b) <= tol, `${m}: ${a} ≠ ${b}`);
const L = (z, qc, fs, stato = "valida", assegnazione = null) => ({ z_m: z, qc, fs, stato, assegnazione });
const base = () => {
  const p = nuovaProvaCptm();
  p.cantiere = "Esempio"; p.id = "CPTM1";
  Object.assign(p.strumento, { tipo_punta: "con_manicotto", passo_nominale_m: 0.2, unita: "kPa" });
  p.strati = [{ id: "1", z_da_m: 0, z_a_m: 2, natura: "limo", gamma_kN_m3: 18, gamma_sat_kN_m3: 19, note: "" },
    { id: "2", z_da_m: 2, z_a_m: 5, natura: "sabbia", gamma_kN_m3: 19, gamma_sat_kN_m3: 20, note: "" }];
  p.letture = [L(0.5, 1000, 20), L(1.0, 3000, 90), L(1.5, 2000, 40)];
  return p;
};

// 1. Modello e schema: i file DP restano alla versione 1, solo i file CPTM scrivono la nuova versione
ok(VERSIONE_SCHEMA === 1 && VERSIONE_SCHEMA_CPTM === 2, "versioni di schema");
const dp = nuovaProva(); ok(dp.versione_schema === 1 && !("tipo_prova" in dp), "nuovaProva (DP) invariata");
const c0 = nuovaProvaCptm();
ok(c0.tipo_prova === "CPTM" && c0.versione_schema === 2 && Array.isArray(c0.letture) && Array.isArray(c0.strati), "nuovaProvaCptm");
ok(c0.strumento.qc_corretta_aste_interne === "non_noto" && c0.strumento.Ct === null && c0.strumento.unita === null, "default: non noto, C_t assente, unità non dichiarata");
ok(!("N" in c0.strumento) && !("m_maglio_kg" in c0.strumento), "nessun campo dello strumento DP");
let p = base();
ok(validaCptm(p).length === 0 && valida(p).length === 0, "prova valida: " + JSON.stringify(validaCptm(p)));
const t = deserializza(serializza(p)); ok(JSON.stringify(t) === JSON.stringify(p), "andata e ritorno del file CPTM");
ok(deserializza(serializza(dp)).versione_schema === 1, "file DP ancora apribile");
let q = structuredClone(p); q.versione_schema = 1; ok(valida(q).length > 0, "CPTM con schema 1 non valido");
q = structuredClone(dp); q.tipo_prova = "CPTM"; ok(valida(q).length > 0, "DP con tipo CPTM non valido");

// 2. Controlli bloccanti
const errCon = (mod, testo) => { q = structuredClone(base()); mod(q); const e = validaCptm(q); ok(e.some((x) => x.includes(testo)), `${testo}: ${JSON.stringify(e)}`); };
errCon((x) => { x.strumento.unita = null; }, "unità");
errCon((x) => { x.strumento.unita = "bar"; }, "unità");
errCon((x) => { x.letture[1].z_m = 0.5; }, "non crescente");
errCon((x) => { x.letture[0].qc = -1; }, "q_c");
errCon((x) => { x.letture[0].fs = -0.1; }, "f_s");
errCon((x) => { x.letture[0].qc = null; }, "q_c");           // dato grezzo mancante: «da inserire», mai 0
errCon((x) => { x.letture[0].stato = "boh"; }, "stato");
errCon((x) => { x.strumento.qc_corretta_aste_interne = "forse"; }, "aste");
errCon((x) => { x.strumento.Ct = -1; }, "C_t");
errCon((x) => { x.strumento.tipo_punta = "elettrica"; }, "punta");
q = structuredClone(base()); q.letture[1].fs = null; ok(validaCptm(q).length === 0, "f_s assente ammessa (facoltativa)");
q = structuredClone(base()); q.letture[1] = L(1.0, null, null, "mancante"); ok(validaCptm(q).length === 0, "lettura mancante senza valori ammessa");
q = structuredClone(base()); q.letture[1] = L(1.0, 0, 0); ok(validaCptm(q).length === 0, "q_c = 0 ammessa (R_f «—»)");

// 3. Unità: calcolo in kPa; 1 kg/cm² = 98,0665 kPa
ok(UNITA_KPA.kPa === 1 && UNITA_KPA.MPa === 1000 && UNITA_KPA["kg/cm2"] === 98.0665, "fattori di unità");
q = base(); q.strumento.unita = "MPa"; q.letture = [L(2, 2, 0.04)];
let r = righeCptm(q)[0]; vicino(r.qc_kPa, 2000, 1e-9, "q_c MPa→kPa"); vicino(r.fs_kPa, 40, 1e-9, "f_s MPa→kPa"); vicino(r.rf, 2, 1e-12, "R_f MPa");
q.strumento.unita = "kg/cm2"; q.letture = [L(10, 10, 0.5)];
r = righeCptm(q)[0]; vicino(r.qc_kPa, 980.665, 1e-9, "q_c kg/cm²→kPa"); vicino(r.fs_kPa, 49.03325, 1e-9, "f_s kg/cm²→kPa"); vicino(r.rf, 5, 1e-12, "R_f kg/cm² (invariante all'unità)");

// 4. R_f = f_s / q_c × 100, solo con q_c > 0 e f_s presente; altrimenti null e motivo
vicino(rf(2000, 40), 2, 1e-12, "rf(2000, 40)"); vicino(rf(1000, 20), 2, 1e-12, "rf(1000, 20)"); vicino(rf(3000, 90), 3, 1e-12, "rf(3000, 90)");
ok(rf(0, 10) === null && rf(null, 10) === null && rf(1000, null) === null && rf(-1, 1) === null, "rf senza dati: null, mai 0");
q = base(); q.letture = [L(0.5, 1000, 20), L(1.0, 0, 5), L(1.5, 2000, null), L(2.0, null, null, "preforo"), L(2.5, null, null, "rifiuto"), L(3.0, null, null, "mancante")];
let R = righeCptm(q);
vicino(R[0].rf, 2, 1e-12, "riga 0");
ok(R[1].rf === null && R[1].motivo.includes("q_c nulla"), "q_c nulla: " + R[1].motivo);
ok(R[2].rf === null && R[2].motivo.includes("f_s non inserita"), "f_s non inserita: " + R[2].motivo);
for (const i of [3, 4, 5]) ok(R[i].rf === null && R[i].motivo.includes(q.letture[i].stato), `stato ${q.letture[i].stato}: ${R[i].motivo}`);
ok(R.every((x) => x.rf === null || x.rf >= 0), "R_f mai negativo");
// nessuna colonna di correlazioni o di tensioni nelle righe CPTM
for (const k of ["Dr", "phi", "cu", "E", "M", "qt", "Ic", "sigma_v0", "u0", "N60_E", "R_pd"]) ok(!(k in R[0]), `riga senza ${k}`);

// 5. Assegnazione agli strati (D3: stessa riga = stessa quota, nessuno spostamento)
q = base(); q.letture = [L(0.5, 1000, 20), L(2.0, 1500, 30), L(5.0, 2500, 50), L(6.0, 2600, 52)];
R = righeCptm(q);
ok(R[0].strato === "1" && R[0].assegnazione_stato === "assegnata", "0,5 m nello strato 1");
ok(R[1].assegnazione_stato === "a_cavallo", "2,0 m sul limite tra due strati: a cavallo, senza scelta");
ok(R[2].strato === "2" && R[2].assegnazione_stato === "assegnata", "fondo dell'ultimo strato appartiene all'ultimo strato");
ok(R[3].assegnazione_stato === "non_assegnata", "oltre gli strati: non assegnata");
q.letture[1].assegnazione = "1"; ok(righeCptm(q)[1].strato === "1" && righeCptm(q)[1].assegnazione_stato === "scelta", "scelta dello strato");
q.letture[1].assegnazione = "esclusa"; ok(righeCptm(q)[1].assegnazione_stato === "esclusa", "esclusa");
ok(righeCptm(base()).every((x, i) => x.z_m === base().letture[i].z_m), "z della riga = z inserita (nessuno spostamento di f_s)");

// 6. Statistiche per strato: letture valide assegnate; n, media, mediana, s (n−1), min, max
const S = statisticheCptm(base()).find((x) => x.id === "1");
ok(S.qc.n === 3 && S.fs.n === 3 && S.rf.n === 3, "n");
vicino(S.qc.media, 2000, 1e-9, "media q_c"); vicino(S.qc.mediana, 2000, 1e-9, "mediana q_c"); vicino(S.qc.s, 1000, 1e-9, "s q_c");
ok(S.qc.min === 1000 && S.qc.max === 3000, "min e max q_c");
vicino(S.fs.media, 50, 1e-9, "media f_s"); vicino(S.fs.mediana, 40, 1e-9, "mediana f_s"); vicino(S.fs.s, Math.sqrt(1300), 1e-9, "s f_s");
vicino(S.rf.media, 7 / 3, 1e-12, "media di R_f = media delle righe, non rapporto delle medie (2,5)");
ok(Math.abs(S.rf.media - 2.5) > 0.1, "la media delle righe differisce dal rapporto delle medie");
vicino(S.rf.mediana, 2, 1e-12, "mediana R_f");
q = base(); q.letture = [L(0.5, 1000, 20), L(1.0, 3000, null), L(1.5, 2000, 40, "mancante")];
const S2 = statisticheCptm(q).find((x) => x.id === "1");
ok(S2.qc.n === 2 && S2.fs.n === 1 && S2.rf.n === 1, "n separati per q_c, f_s e R_f; le letture non valide escluse");
ok(statisticheCptm(q).find((x) => x.id === "2").qc.n === 0, "strato senza letture: n = 0");

// 7. Avvisi non bloccanti (D1 e passo)
q = base(); const av = (v) => { q.strumento.qc_corretta_aste_interne = v; return avvisiCptm(q).filter((x) => x.includes("aste interne")); };
ok(av("si").length === 0 && av("non_noto").length === 0, "nessun avviso con «sì» o «non noto»");
ok(av("no").length === 1 && /non (è|viene) corrett|non corrett/.test(av("no")[0]), "avviso con «no»: " + JSON.stringify(av("no")));
const prima = JSON.stringify(righeCptm(q)); q.strumento.qc_corretta_aste_interne = "si"; ok(prima === JSON.stringify(righeCptm(q)), "D1: il campo non modifica alcun valore");
q = base(); q.strumento.Ct = 0.8; ok(JSON.stringify(righeCptm(q)) === JSON.stringify(righeCptm(base())), "D2: C_t dichiarato non entra nei calcoli");
q = base(); q.letture = [L(0.2, 1, 0.1), L(0.4, 1, 0.1), L(0.71, 1, 0.1)];
ok(avvisiCptm(q).some((x) => x.includes("passo")), "passo nominale 0,2 m: 0,31 m di differenza segnalato");
q.letture[2].z_m = 0.6005; ok(!avvisiCptm(q).some((x) => x.includes("passo")), "scarto ≤ 1 mm: nessun avviso");
q.strumento.passo_nominale_m = null; q.letture[2].z_m = 0.71; ok(!avvisiCptm(q).some((x) => x.includes("passo")), "passo non dichiarato: nessun avviso");

// 8. Catalogo: q_c, f_s, R_f calcolabili; nessuna correlazione abilitata
ok(["qc", "fs", "Rf"].every((id) => CATALOGO[id] && calcolabile(id)), "q_c, f_s, R_f calcolabili");
ok(CATALOGO.Rf.parametro.includes("rapporto di attrito meccanico"), "R_f etichettato «rapporto di attrito meccanico»");
// dalla v0.5.2 (14/12/2026) Su_cpt è in bozza (test/cu-cptm.test.mjs); le altre correlazioni CPTM restano disabilitate
for (const id of ["E_cpt"]) ok(CATALOGO[id] && !calcolabile(id) && CATALOGO[id].stato_uso === "disabilitata", `${id} disabilitata`);
for (const id of ["Dr_cpt", "phi_cpt", "M_cpt"]) ok(CATALOGO[id]?.stato_fonte === "calcolabile_con_avvertenza" && calcolabile(id), `${id} calcolabile con avvertenza (v1.0.4)`);

// 9. Stampa: dichiarazione obbligatoria, dicitura NTC, nessun contenuto DP
const D = datiStampa(base(), { dataStampa: "12/12/2026", parametri: false }); // v1.0.4: rapporto base (parametri inclusi per impostazione)
ok(D.bloccata === null || D.bloccata === false || D.bloccata === undefined || D.bloccata === "" , "stampa non bloccata: " + D.bloccata);
const tutto = JSON.stringify({ ...D, sezioni: D.sezioni.filter((s) => !s.differenze) }); // «Differenze attese» controllate in test/differenze.test.mjs
for (const f of ["non è confrontabile", "ASTM D3441", "separazione", "non completa", "convenzione di modello", "dietro la punta", "punta meccanica"])
  ok(DICHIARAZIONE_CPTM.includes(f), `dichiarazione contiene «${f}»`);
ok(tutto.includes(JSON.stringify(DICHIARAZIONE_CPTM).slice(1, -1)), "la dichiarazione intera è nella stampa");
ok(/rapporto di attrito meccanico/.test(tutto), "R_f etichettato nella stampa");
ok(D.sezioni.some((s) => s.dicitura === DICITURA), "dicitura NTC 2018 §6.2.2 in stampa");
ok(!/N60|R_pd|φ′|c_u|Dr \(|rivestimento|maglio/.test(tutto), "nessuna voce DP né correlazione nella stampa");
ok(D.sezioni.some((s) => s.profilo), "profilo q_c/f_s/R_f in stampa");
q = base(); q.letture = []; ok(datiStampa(q).bloccata, "senza letture la stampa è bloccata");
q = base(); q.strumento.unita = null; ok(datiStampa(q).bloccata, "con errori bloccanti la stampa è bloccata");
q = base(); q.strumento.qc_corretta_aste_interne = "no";
ok(JSON.stringify(datiStampa(q)).includes("aste interne"), "avviso D1 riportato nella stampa");
// i file DP producono la stampa DP invariata
const dpS = nuovaProva(); Object.assign(dpS.strumento, { classe: "DPSH-B", m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2 });
dpS.letture = [{ z_m: 0.2, N: 5, Nr: 0, stato: "valida" }]; dpS.strati = [{ id: "1", z_da_m: 0, z_a_m: 1, natura: "sabbia", gamma_kN_m3: 18, gamma_sat_kN_m3: 19, note: "" }];
ok(datiStampa(dpS, { dataStampa: "12/12/2026" }).titolo.includes("dinamica"), "stampa DP invariata");
console.log(`ok cptm (${n} controlli)`);
