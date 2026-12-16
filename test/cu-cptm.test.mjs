// c_u da CPT a punta meccanica (v0.5.2) – specifica approvata il 14/12/2026 (claude/soilsite-v052-cu-cptm-specifica.md).
// I numeri attesi sono casi interni calcolati a mano, dichiarati tali: c_u = (q_c − σv0)/N_k (Kulhawy & Mayne 1990, EPRI EL-6800,
// eq. 4-61, p. 4-55); σv0 = Σ γ·Δz (AGI 1977, p. 93). Nessun valore è preso da un esempio pubblicato.
import assert from "node:assert/strict";
import { nuovaProvaCptm, validaCptm, righeCptm } from "../modello/cptm.js";
import { valida, serializza, deserializza } from "../modello/prova.js";
import { retinoStrato } from "../modello/retini.js";
import { cuCptmLetture, statisticheCuCptm, avvisiCuCptm, pannelloCuCptm, copiaNk, calcolaCuCptm, DICHIARAZIONE_CU_CPTM, NOTA_PERCORSI_CU,
  NK_RIFERIMENTO, ORIGINI_NK, MOTIVO_QC_SV0, AVVISO_CU_CPTM_GRANULARE } from "../moduli/cu-cptm.js";
import { CATALOGO, calcolabile } from "../catalogo/catalogo.js";
import { datiStampa } from "../modello/stampa.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const vicino = (a, b, tol, m) => ok(typeof a === "number" && Math.abs(a - b) <= tol, `${m}: ${a} ≠ ${b}`);
const L = (z, qc, fs = null, stato = "valida", assegnazione = null) => ({ z_m: z, qc, fs, stato, assegnazione });
const base = () => {
  const p = nuovaProvaCptm(); p.cantiere = "Esempio"; p.id = "CPTM-cu";
  Object.assign(p.strumento, { tipo_punta: "con_manicotto", unita: "kPa" });
  p.strati = [{ id: "1", z_da_m: 0, z_a_m: 3, natura: "argilla limosa", gamma_kN_m3: 18, gamma_sat_kN_m3: 19, note: "",
    N_k: 15, N_k_origine: "da_letteratura", N_k_motivazione: "caso interno di prova" },
  { id: "2", z_da_m: 3, z_a_m: 6, natura: "sabbia", gamma_kN_m3: 19, gamma_sat_kN_m3: 20, note: "" }];
  p.falda = { quota_m: 1, non_rilevata: false, note: "" };
  p.letture = [L(0.5, 600, 10), L(1.0, 800, 20), L(2.0, 1000, 30)];
  return p;
};

// 1. Formula e casi interni (σv0: 0,5 m → 9; 1,0 m → 18; 2,0 m → 18 + 19 = 37 kPa)
vicino(calcolaCuCptm(1000, 37, 15), 963 / 15, 1e-12, "calcolaCuCptm");
let C = cuCptmLetture(base()).righe;
vicino(C[0].sigma_v0, 9, 1e-9, "σv0 a 0,5 m"); vicino(C[2].sigma_v0, 37, 1e-9, "σv0 a 2,0 m");
vicino(C[2].u0, 9.81, 1e-9, "u0 a 2,0 m"); vicino(C[2].sigma_v0_eff, 37 - 9.81, 1e-9, "σ′v0 a 2,0 m");
vicino(C[0].cu, 591 / 15, 1e-9, "c_u 0,5 m"); vicino(C[1].cu, 782 / 15, 1e-9, "c_u 1,0 m"); vicino(C[2].cu, 963 / 15, 1e-9, "c_u 2,0 m");
ok(C.every((c) => c.avviso === null && c.motivo === null), "strato argilloso con N_k nel campo 7–18: nessun avviso");
ok(C.every((c) => c.cu_nkmax === null), "senza N_k,max nessun intervallo");
// unità: MPa e kg/cm² convertite in kPa prima del calcolo
let q = base(); q.strumento.unita = "MPa"; q.letture = [L(2.0, 1.0)];
vicino(cuCptmLetture(q).righe[0].cu, 963 / 15, 1e-9, "q_c in MPa");
q.strumento.unita = "kg/cm2"; q.letture = [L(2.0, 10)];
vicino(cuCptmLetture(q).righe[0].cu, (980.665 - 37) / 15, 1e-9, "q_c in kg/cm²");
// f_s non entra nel calcolo
q = base(); q.letture.forEach((r) => { r.fs = null; }); ok(JSON.stringify(cuCptmLetture(q).righe.map((r) => r.cu)) === JSON.stringify(C.map((r) => r.cu)), "f_s non usata");

// 2. N_k,max: intervallo; c_u con N_k,max è il valore più basso
q = base(); q.strati[0].N_k_max = 18; C = cuCptmLetture(q).righe;
vicino(C[2].cu_nkmax, 963 / 18, 1e-9, "c_u con N_k,max"); ok(C[2].cu_nkmax < C[2].cu, "c_u(N_k,max) < c_u(N_k)");
q.strati[0].N_k_max = 15; ok(cuCptmLetture(q).righe[2].cu_nkmax === null, "N_k,max = N_k: nessun intervallo");

// 3. Motivi del «—» (mai 0)
const motivo = (mod, i = 2) => { const x = base(); mod(x); const r = cuCptmLetture(x).righe[i]; ok(r.cu === null, "c_u nulla"); return r.motivo; };
ok(motivo((x) => { delete x.strati[0].N_k; }).includes("N_k non dichiarato"), "senza N_k");
ok(motivo((x) => { x.strati[0].N_k_origine = null; }).includes("origine e motivazione"), "senza origine");
ok(motivo((x) => { x.strati[0].N_k_motivazione = "  "; }).includes("origine e motivazione"), "motivazione vuota");
ok(motivo((x) => { x.letture[2].qc = 30; }) === MOTIVO_QC_SV0, "q_c ≤ σv0");
ok(motivo((x) => { x.letture[2].qc = 37; }) === MOTIVO_QC_SV0, "q_c = σv0");
ok(motivo((x) => { x.letture[2] = L(2.0, null, null, "mancante"); }).includes("mancante"), "lettura mancante");
ok(motivo((x) => { x.strati[0].gamma_sat_kN_m3 = null; }).includes("σv0 non calcolata"), "σv0 non calcolabile");
ok(motivo((x) => { x.letture[2] = L(7.0, 1000); }).includes("non assegnata"), "lettura oltre gli strati");
ok(motivo((x) => { x.letture[2] = L(3.0, 1000); }).includes("a cavallo"), "lettura sul limite senza scelta");
ok(motivo((x) => { x.letture[2] = L(3.0, 1000, null, "valida", "esclusa"); }).includes("esclusa"), "lettura esclusa");
q = base(); q.letture[2] = L(3.0, 1000, null, "valida", "1"); vicino(cuCptmLetture(q).righe[2].cu, (1000 - (18 + 19 * 2)) / 15, 1e-9, "lettura sul limite scelta nello strato 1");
q = base(); q.falda = { quota_m: null, non_rilevata: false, note: "" };
vicino(cuCptmLetture(q).righe[2].cu, (1000 - 36) / 15, 1e-9, "falda non dichiarata: σv0 con γ su tutta la verticale (c_u calcolata)");

// 4. Avvisi non bloccanti
q = base(); q.strati[1] = { ...q.strati[1], N_k: 15, N_k_origine: "tarato_in_sito", N_k_motivazione: "prova" }; q.letture.push(L(4.0, 3000));
let r = cuCptmLetture(q).righe[3]; ok(r.cu !== null && r.avviso.includes(AVVISO_CU_CPTM_GRANULARE), "strato sabbioso: avviso, valore calcolato");
q = base(); q.strati[0].N_k = 20; r = cuCptmLetture(q).righe[2]; vicino(r.cu, 963 / 20, 1e-9, "N_k = 20 calcolato"); ok(r.avviso.includes("fuori da 7–18"), "N_k fuori campo: avviso");
q = base(); q.strati[0].N_k_max = 25; ok(cuCptmLetture(q).righe[2].avviso.includes("25"), "N_k,max fuori campo: avviso");
ok(NK_RIFERIMENTO.min === 7 && NK_RIFERIMENTO.max === 18, "campo di riferimento 7–18");
q = base(); delete q.strati[0].N_k; q.strati[1].natura = "sabbia";
const AV = avvisiCuCptm(q); ok(AV.length === 1 && AV[0].includes("Strato 1") && AV[0].includes("N_k"), "strato coesivo senza N_k segnalato: " + AV);
ok(avvisiCuCptm(base()).length === 0, "nessuna segnalazione con N_k presente");

// 5. Statistiche per strato e percorsi
q = base(); q.strati[0].N_k_max = 18;
const S = statisticheCuCptm(q).find((x) => x.id === "1");
ok(S.cu.n === 3, "n"); vicino(S.cu.media, 2336 / 45, 1e-9, "media c_u"); vicino(S.cu.mediana, 782 / 15, 1e-9, "mediana c_u");
const R = righeCptm(q), mQc = (600 + 800 + 1000) / 3, mSv = (9 + 18 + 37) / 3;
vicino(calcolaCuCptm(mQc, mSv, 15), S.cu.media, 1e-9, "aggrega → correla = correla → aggrega per la media (linearità)");
vicino(S.cu_da_mediane, (800 - 18) / 15, 1e-9, "c_u dalle mediane di q_c e σv0");
ok(R.length === 3 && S.cu_nkmax.n === 3, "statistiche anche con N_k,max");
ok(S.riepilogo.includes("Strato 1 – argilla limosa") && S.riepilogo.includes("N_k 15 (da letteratura)") && S.riepilogo.includes("c_u media 51,9 kPa") &&
  S.riepilogo.includes("(n = 3)") && S.riepilogo.includes("N_k,max 18") && !S.riepilogo.includes("bozza"), "riepilogo in una riga: " + S.riepilogo);
ok(statisticheCuCptm(q).find((x) => x.id === "2").riepilogo === null, "strato senza c_u: nessun riepilogo");
ok(NOTA_PERCORSI_CU.includes("lineare") && NOTA_PERCORSI_CU.includes("mediana"), "nota sui due percorsi");

// 6. Profilo: pannello c_u con N_k e N_k,max
const P = pannelloCuCptm(q); ok(P.punti.length === 3 && P.punti_alt.length === 3 && P.etichetta === "c_u (kPa)", "pannello c_u");
vicino(P.punti[2].x, 963 / 15, 1e-9, "punto del pannello"); ok(P.punti[2].y === 2, "quota del punto");

// 7. Copia di N_k sugli strati con lo stesso retino CARG
q = base(); q.strati.push({ id: "3", z_da_m: 6, z_a_m: 8, natura: "Argilla limosa grigia", gamma_kN_m3: 18, gamma_sat_kN_m3: 19, note: "" });
const fatti = copiaNk(q, "1", retinoStrato);
ok(JSON.stringify(fatti) === '["3"]' && q.strati[2].N_k === 15 && q.strati[2].N_k_origine === "da_letteratura", "copia su strato con lo stesso retino");
ok(q.strati[1].N_k === undefined, "strato con retino diverso non toccato");

// 8. Modello e file: campi facoltativi, nessun default, controlli
ok(validaCptm(base()).length === 0 && valida(base()).length === 0, "prova con N_k valida");
const vuota = nuovaProvaCptm(); ok(!JSON.stringify(vuota).includes("N_k"), "nessun campo N_k nella prova nuova");
q = base(); delete q.strati[0].N_k; delete q.strati[0].N_k_origine; delete q.strati[0].N_k_motivazione;
ok(validaCptm(q).length === 0, "file 0.5.1 senza N_k ancora valido");
ok(JSON.stringify(deserializza(serializza(base()))) === JSON.stringify(base()), "andata e ritorno con N_k");
const err = (mod, t) => { const x = base(); mod(x); const e = validaCptm(x); ok(e.some((y) => y.includes(t)), `${t}: ${JSON.stringify(e)}`); };
err((x) => { x.strati[0].N_k = 0; }, "N_k");
err((x) => { x.strati[0].N_k = -3; }, "N_k");
err((x) => { x.strati[0].N_k_max = 10; }, "≥ N_k");
err((x) => { x.strati[1].N_k_max = 10; }, "solo con N_k");
err((x) => { x.strati[0].N_k_origine = "stimato"; }, "N_k_origine");
ok(ORIGINI_NK.length === 2 && ORIGINI_NK.includes("tarato_in_sito") && ORIGINI_NK.includes("da_letteratura"), "origini di N_k");

// 9. Dichiarazione, catalogo, stampa
for (const f of ["eq. 4-61", "p. 4-55", "N_k è dichiarato", "elettrici e meccanici", "p. 4-56", "App. B, p. B-4", "sovrastimata", "q_T"])
  ok(DICHIARAZIONE_CU_CPTM.includes(f), `dichiarazione contiene «${f}»`);
ok(CATALOGO.Su_cpt.stato_fonte === "calcolabile_con_avvertenza" && calcolabile("Su_cpt") && CATALOGO.Su_cpt.inclusione_documenti_ufficiali === "si", "catalogo: Su_cpt calcolabile con avvertenza, nel rapporto (v1.0.4)");
for (const id of ["E_cpt"]) ok(!calcolabile(id), `catalogo: ${id} disabilitata`);
const Dd = datiStampa(base(), { dataStampa: "14/12/2026", parametri: false }); // v1.0.4: parametri inclusi per impostazione
const D = JSON.stringify({ ...Dd, sezioni: Dd.sezioni.filter((s) => !s.differenze) });
ok(!/c_u|N_k/.test(D), "c_u e N_k non nelle letture del rapporto base");
ok(/c_u/.test(JSON.stringify(datiStampa(base(), { dataStampa: "14/12/2026" }))), "c_u nella sezione dei parametri (inclusa per impostazione)");
ok(D.includes("σv0") && D.includes("σ′v0"), "tensioni in stampa");
console.log(`ok cu-cptm (${n} controlli)`);
