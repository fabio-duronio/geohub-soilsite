// SoilSite 1.0.2 – suite di riferimento e casi limite dell'audit del 15/12/2026 (scheda 1.0.2 approvata il 15/12/2026).
// Ogni valore atteso è calcolato a mano dalla fonte indicata e confrontato con una tolleranza numerica esplicita
// (mai uguaglianza esatta sui numeri reali).
//
// Fixture test/dati/p2-ricostruzione.json – STATO DICHIARATO: ricostruzione della prova «P2» di Fabio dal rapporto stampato,
// non il file originale. Dichiara classe «DPSH-A» con passo 0,30 m, aste 4,6 kg/m e punta a 60°, cioè i dati del
// penetrometro AGI 1977 (§8.2.2–8.2.3): il test si ATTENDE gli avvisi di passo e di angolo della punta (D4). Il passo di
// calcolo resta quello dichiarato (0,30 m, fuori tolleranza rispetto a 0,10/0,20 m), quindi i valori non cambiano.
// Se il file originale avesse un'altra classe o «nessuna classe», questa fixture va sostituita e il test aggiornato.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calcolaBeta } from "../moduli/beta.js";
import { nsptEqLetture } from "../moduli/nspteq.js";
import { n60eLetture } from "../moduli/n60e.js";
import { cnLetture } from "../moduli/cn.js";
import { n160eLetture } from "../moduli/n160e.js";
import { drLetture } from "../moduli/dr.js";
import { phiLetture, cuLetture, eLetture, mLetture } from "../moduli/km1990.js";
import { rpdLetture } from "../moduli/rpd.js";
import { tensioniLetture } from "../moduli/tensioni.js";
import { assegnaLetture } from "../modello/strati.js";
import { calcolaDescrittive } from "../modello/statistiche.js";
import { avvisiClasse, avvisiCampoNormale, passoDiCalcolo, strumentoDiCalcolo } from "../modello/classi.js";
import { sintesiParametri } from "../modello/sintesi.js";
import { nuovaProvaCptm, righeCptm, avvisiCptm } from "../modello/cptm.js";
import { cuCptmLetture } from "../moduli/cu-cptm.js";
import { cptmSabbieLetture } from "../moduli/cptm-sabbie.js";
import { leggiLettureCptm } from "../importa/incolla-cptm.js";
import { leggiLetture } from "../importa/incolla.js";
import { nuovaProva } from "../modello/prova.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
/** |x − atteso| ≤ toll (tolleranza assoluta dichiarata per ogni caso). */
const vicino = (x, atteso, toll, m) => ok(typeof x === "number" && Math.abs(x - atteso) <= toll, `${m}: ${x} invece di ${atteso} ± ${toll}`);
const P2 = () => JSON.parse(readFileSync(new URL("./dati/p2-ricostruzione.json", import.meta.url), "utf8"));

// ── A. Caso P2, riga z = 8,4 m, N = 18, strato 2 (ingressi della fixture) ──────────────────────────────────
const p = P2(), i = p.letture.findIndex((r) => Math.abs(r.z_m - 8.4) < 1e-9);
ok(i >= 0 && p.letture[i].N === 18, "riga z = 8,4 m con N = 18");
// stato dichiarato della fixture: avvisi D4 attesi, passo di calcolo = dichiarato
const AV = avvisiClasse(p.strumento);
ok(AV.length === 2 && AV[0].startsWith("Passo 0,3 m diverso dall'intervallo di conteggio della classe DPSH-A") && AV[1].startsWith("Angolo della punta 60°"), "P2: avvisi di passo e angolo (D4): " + JSON.stringify(AV));
ok(passoDiCalcolo(p.strumento) === 0.3, "P2: passo di calcolo = dichiarato 0,30 m");
// σv0 = 18·5 + 19·3 + 20·0,4 = 155,0; u0 = 9,81·0,4 = 3,924; σ′v0 = 151,076 kPa (AGI 1977, pp. 93 e 95)
const T = tensioniLetture(p).righe[i];
vicino(T.sigma_v0, 155.0, 1e-9, "σv0"); vicino(T.u0, 3.924, 1e-9, "u0"); vicino(T.sigma_v0_eff, 151.076, 1e-9, "σ′v0");
// caso 4 – β = [mgh/(A·δ)]_DP / [mgh/(A·δ)]_SPT, δ_DP = 0,30 m (EN ISO 22476-2:2005, All. E, E.3 con m′ = 0, p. 26; SPT AGI 1977, §8.1)
// W_DP = 63,5·9,81·0,5/0,0016 = 194,667 kJ/m²; W_SPT = 63,5·9,81·0,76/(π·0,051²/4) = 231,753 kJ/m²
const b = calcolaBeta(strumentoDiCalcolo(p.strumento));
vicino(b.lavoro_DP_kJ_m2, 194.667, 1e-3, "W_DP"); vicino(b.lavoro_SPT_kJ_m2, 231.753, 1e-3, "W_SPT"); vicino(b.beta, 0.83998, 1e-5, "β con passo 0,30 m");
// caso 5–7 – N_SPT,eq = β·N; N60,E = N_SPT,eq·80/60 (Skempton 1986, eq. 8, p. 430); C_N = (100/σ′v0)^0,5 (Youd, Idriss et al. 2001, p. 820)
vicino(nsptEqLetture(p).righe[i].valore, 15.1196, 1e-4, "N_SPT,eq");
vicino(n60eLetture(p).righe[i].valore, 20.1594, 1e-4, "N60,E");
vicino(cnLetture(p).righe[i].valore, 0.81358, 1e-5, "C_N");
vicino(n160eLetture(p).righe[i].valore, 16.4014, 1e-4, "(N1)60,E");
// caso 8 – Dr = √[(N1)60,E/60] (Skempton 1986, pp. 444 e 446)
vicino(drLetture(p).righe[i].valore, 0.52283, 1e-5, "Dr DP");
// caso 9 – φ′ = tan⁻¹[N60,E/(12,2 + 20,3·σ′v0/pa)]^0,34, pa = 101,3 kPa (EL-6800, eq. 4-11, p. 4-14)
vicino(phiLetture(p).righe[i].valore, 37.818, 1e-3, "φ′ DP (°)");
// caso 10 – c_u = 0,06·pa·N60,E (eq. 4-59); E′ = 10·pa·N60,E (sabbie pulite NC, eq. 5-26b)
vicino(cuLetture(p).righe[i].valore, 122.529, 1e-3, "c_u DP (kPa)");
vicino(eLetture(p).righe[i].valore, 20.421, 1e-3, "E′ DP (MPa)");
// caso 11 – R_pd: n = ⌊8,4⌋ + 1 = 9; m′ = 4,6·9·1 + 18 = 59,4 kg; e = 0,30/18; r_d = 63,5·9,81·0,5/(0,0016·e) = 11,680 MPa;
// q_d = 63,5/(63,5 + 59,4)·r_d = 6,0348 MPa (EN ISO 22476-2:2005, All. E, E.1 ed E.3, p. 26; Δ = 0,30 m: generalizzazione dichiarata)
const R = rpdLetture(p).righe[i];
ok(R.n_aste === 9, "n aste = 9"); vicino(R.mPrime, 59.4, 1e-9, "m′ (kg)");
vicino(R.rd / 1e6, 11.680, 1e-3, "r_d (MPa)"); vicino(R.qd / 1e6, 6.0348, 1e-4, "R_pd = q_d (MPa)");
// statistiche di N per strato (n, media, mediana, s con n − 1, min, max), dal ricalcolo indipendente dell'audit
const A = assegnaLetture(p).righe;
const atteso = { 1: [15, 7.333, 7, 2.410, 4, 12], 2: [33, 24.485, 23, 7.311, 14, 37], 3: [16, 41.125, 41, 3.304, 36, 46] };
for (const [id, [nn, me, md, s, mi, ma]] of Object.entries(atteso)) {
  const d = calcolaDescrittive(p.letture.filter((r, k) => r.stato === "valida" && A[k].strato === id).map((r) => r.N));
  ok(d.n === nn && d.mediana === md && d.min === mi && d.max === ma, `strato ${id}: n, mediana, min, max`);
  vicino(d.media, me, 1e-3, `strato ${id}: media`); vicino(d.s, s, 1e-3, `strato ${id}: s`);
}
ok(A.filter((a) => a.stato_assegnazione === "a_cavallo").length === 1, "P2: una lettura a cavallo (5,1 m)");

// ── B. Caso 12 – M DP = f·pa·N60,E con PI 30 → f = 4,68: M = 4,7408 MPa (eq. 6-13, Fig. 6-9) ─────────────
// riga z = 15,3 m, N = 36: N60,E = 0,839976·36·80/60 = 40,31883; M = 4,68·101,3·40,31883/1000 = 19,114511 MPa (valore fisso, audit 5, M5)
{ const q = P2(); q.strati[2].PI = 30; const k = q.letture.findIndex((r) => Math.abs(r.z_m - 15.3) < 1e-9);
  ok(k >= 0 && q.letture[k].N === 36, "riga z = 15,3 m con N = 36");
  vicino(n60eLetture(q).righe[k].valore, 40.31883, 1e-5, "N60,E a 15,3 m"); vicino(mLetture(q).righe[k].valore, 19.114511, 1e-6, "M DP (MPa)"); }

// ── C. Caso 13 – CPTM in kg/cm² (1 kg/cm² = 98,0665 kPa), strato coesivo, γ 19, falda non rilevata ────────
{ const c = nuovaProvaCptm(); c.id = "CPTM-kgcm2"; Object.assign(c.strumento, { tipo_punta: "con_manicotto", unita: "kg/cm2" });
  c.strati = [{ id: "1", z_da_m: 0, z_a_m: 2, natura: "argilla", gamma_kN_m3: 19, gamma_sat_kN_m3: 20, note: "",
    alfa_M: 2, alfa_M_origine: "da_letteratura", alfa_M_motivazione: "caso di riferimento", N_k: 15, N_k_origine: "da_letteratura", N_k_motivazione: "caso di riferimento" }];
  c.falda = { quota_m: null, non_rilevata: true, note: "" };
  c.letture = [{ z_m: 0.4, qc: 10, fs: null, stato: "valida" }, { z_m: 0.6, qc: 12, fs: 0.5, stato: "valida" }];
  // c_u = (10·98,0665 − 19·0,4)/15 = 64,871 kPa (EL-6800 eq. 4-61; EN 1997-2 eq. 4.1)
  vicino(cuCptmLetture(c).righe[0].cu, 64.871, 1e-3, "c_u CPTM in kg/cm²");
  // R_f = 0,5/12·100 = 4,1667 % (ASTM D3441-98, §3.1.7); M coesivi = 2·12·98,0665/1000 = 2,3536 MPa (eq. 6-14)
  vicino(righeCptm(c)[1].rf, 4.1667, 1e-4, "R_f CPTM"); vicino(cptmSabbieLetture(c).righe[1].M, 2.3536, 1e-4, "M coesivi CPTM"); }

// ── D. D1 – N = 0: correlazioni «—» con motivo, escluse da media, s, min, max e contate nella sintesi ─────
{ const q = P2(); const k = q.letture.findIndex((r, j) => r.stato === "valida" && A[j].strato === "2"); q.letture[k].N = 0;
  for (const f of [drLetture, phiLetture, cuLetture, eLetture]) ok(f(q).righe[k].valore === null && f(q).righe[k].motivo === "N = 0: correlazione non applicabile", `${f.name}: N = 0`);
  ok(nsptEqLetture(q).righe[k].valore === 0 && n60eLetture(q).righe[k].valore === 0, "N_SPT,eq e N60,E = 0 restano");
  const v = sintesiParametri(q).strati.find((s) => s.id === "2").voci.phi;
  ok(v.n_validi === v.n_letture - 1 && v.motivi.some((m) => m.motivo === "N = 0: correlazione non applicabile" && m.conteggio === 1), "sintesi: N = 0 contato tra i motivi");
  ok(v.min > 0, "sintesi: nessuno 0 nel minimo di φ′"); }

// ── E. D2 – tolleranza unica di 1 mm: entro → passo della classe; fuori → dichiarato con avviso ───────────
{ const s = { classe: "DPSH-A", preset: null, passo_m: 0.2009 };
  ok(passoDiCalcolo(s) === 0.2 && avvisiClasse({ ...s }).every((a) => !a.startsWith("Passo")), "0,2009 m → passo della classe 0,20 m, nessun avviso");
  ok(passoDiCalcolo({ ...s, passo_m: 0.2011 }) === 0.2011 && avvisiClasse({ ...s, passo_m: 0.2011 }).some((a) => a.startsWith("Passo 0,2011 m")), "0,2011 m → passo dichiarato con avviso");
  ok(passoDiCalcolo({ classe: null, passo_m: 0.2009 }) === 0.2009, "senza classe: passo dichiarato");
  ok(passoDiCalcolo({ classe: "DPSH-A", preset: "AGI 1977", passo_m: 0.3 }) === 0.3 && avvisiClasse({ classe: "DPSH-A", preset: "AGI 1977", passo_m: 0.3, angolo_punta_deg: 60 }).length === 0, "preset AGI 1977: nessun controllo di classe"); }
{ // per lettura: Δ entro 1 mm → R_pd con e = passo/N e nessun avviso; Δ oltre → avviso e nessun valore
  const q = nuovaProva(); Object.assign(q.strumento, { classe: "DPSH-B", m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, angolo_punta_deg: 90,
    passo_m: 0.2, m_aste_per_m_kg_m: 6, lunghezza_aste_m: 1, m_incudine_guida_kg: 20 });
  q.strati = [{ id: "1", z_da_m: 0, z_a_m: 3, natura: "sabbia", gamma_kN_m3: 18, gamma_sat_kN_m3: 20, note: "" }];
  q.letture = [{ z_m: 0.2, N: 10, Nr: 0, stato: "valida" }, { z_m: 0.4009, N: 10, Nr: 0, stato: "valida" }, { z_m: 0.6020, N: 10, Nr: 0, stato: "valida" }];
  const r = rpdLetture(q).righe, av = assegnaLetture(q).avvisi;
  vicino(r[1].e, 0.02, 1e-12, "Δ = 0,2009 m: e = passo/N");
  ok(r[2].qd === null && r[2].motivo.startsWith("intervallo di conteggio Δ diverso dal passo"), "Δ = 0,2011 m: nessun R_pd");
  ok(av.length === 1 && av[0].startsWith("Lettura a 0,602 m") && av[0].includes("oltre la tolleranza di 1 mm"), "un solo avviso, sulla lettura fuori tolleranza: " + JSON.stringify(av));
  ok(nsptEqLetture(q).righe[1].valore !== null && nsptEqLetture(q).righe[2].valore === null, "N_SPT,eq: stessa regola"); }
{ // CPTM: quota entro 1 mm dal limite tra due strati = a cavallo
  const c = nuovaProvaCptm(); Object.assign(c.strumento, { tipo_punta: "con_manicotto", unita: "MPa" });
  c.strati = [{ id: "1", z_da_m: 0, z_a_m: 2, natura: "sabbia", gamma_kN_m3: 18, gamma_sat_kN_m3: 20, note: "" },
    { id: "2", z_da_m: 2, z_a_m: 4, natura: "sabbia", gamma_kN_m3: 18, gamma_sat_kN_m3: 20, note: "" }];
  c.letture = [1.9995, 2.0008, 2.0015, 3.9995, 4.0008, 4.0015].map((z) => ({ z_m: z, qc: 5, fs: null, stato: "valida" }));
  const st = righeCptm(c).map((r) => r.assegnazione_stato + ":" + r.strato);
  ok(JSON.stringify(st) === JSON.stringify(["a_cavallo:null", "a_cavallo:null", "assegnata:2", "assegnata:2", "assegnata:2", "non_assegnata:null"]), "CPTM: limite e fondo dell'ultimo strato entro 1 mm: " + JSON.stringify(st));
  c.strumento.passo_nominale_m = 0.2; c.letture = [{ z_m: 0.2, qc: 5, fs: null, stato: "valida" }, { z_m: 0.4009, qc: 5, fs: null, stato: "valida" }, { z_m: 0.6020, qc: 5, fs: null, stato: "valida" }];
  ok(avvisiCptm(c).length === 1, "CPTM: passo nominale, avviso solo oltre 1 mm"); }

// ── F. D4/M8 – angolo della punta e campo normale ────────────────────────────────────────────────────────
{ ok(avvisiClasse({ classe: "DPH", passo_m: 0.1, angolo_punta_deg: 90 }).length === 0, "DPH conforme: nessun avviso");
  ok(avvisiClasse({ classe: "DPH", passo_m: 0.2, angolo_punta_deg: 90 }).some((a) => a.includes("(0,10 m; EN ISO 22476-2:2005, §5.3, p. 7)")), "DPH con 0,20 m: avviso");
  const q = { strumento: { classe: "DPSH-B", passo_m: 0.2 }, letture: [4, 5, 100, 101].map((N, k) => ({ z_m: 0.2 * (k + 1), N, stato: "valida" })) };
  const m = avvisiCampoNormale(q);
  ok(m.length === 1 && m[0].startsWith("2 letture con N20 fuori dal campo normale 5–100") && m[0].includes("(EN ISO 22476-2:2005, §5.3, p. 8)") && m[0].endsWith("z = 0,2; 0,8 m."), "campo normale N20: " + JSON.stringify(m));
  ok(avvisiCampoNormale({ ...q, letture: q.letture.slice(0, 2) })[0].startsWith("1 lettura con N20"), "singolare (M1)");
  ok(avvisiCampoNormale({ ...q, strumento: { classe: "DPSH-B", passo_m: 0.1 } }).length === 0, "DPSH contata ogni 0,10 m: nessun controllo del campo (R2)");
  ok(avvisiClasse({ classe: "DPH", passo_m: 0.3, angolo_punta_deg: 90 })[0].includes("preset AGI 1977") && !avvisiClasse({ classe: "DPH", passo_m: 0.0989, angolo_punta_deg: 90 })[0].includes("preset AGI 1977"), "consiglio AGI solo con 0,30 m (M3)");
  ok(avvisiCampoNormale({ ...q, strumento: { classe: "DPSH-B", passo_m: 0.3 } }).length === 0, "passo non della classe: nessun avviso di campo");
  ok(avvisiCampoNormale({ ...q, strumento: { classe: "DPL", passo_m: 0.1 } })[0].includes("N10 fuori dal campo normale 3–50"), "campo normale N10"); }

// ── G. D3 e M4 – importazione e coerenza sintattica ──────────────────────────────────────────────────────
{ const c = nuovaProvaCptm(); Object.assign(c.strumento, { tipo_punta: "con_manicotto", unita: "kPa" });
  const e = leggiLettureCptm("0,2;1.500;25\n0,4;2300;30", c);
  ok(e.errori.length === 0 && e.letture[0].qc === 1.5 && e.avvisi.length === 1 && e.avvisi[0].riga === 1 && e.avvisi[0].messaggio.includes("possibile separatore delle migliaia"), "kPa: «1.500» con avviso");
  ok(leggiLettureCptm("0,2;0.500;25", c).avvisi.length === 0, "kPa: «0.500» resta un decimale (M2)");
  c.strumento.unita = "MPa"; ok(leggiLettureCptm("0,2;1.500;25", c).avvisi.length === 0, "MPa: nessun avviso");
  ok(leggiLettureCptm("0.2 1500\n0.4 1600", c).errori[0].messaggio === "Separatore non riconosciuto: usare tabulatore o «;».", "CPTM: separatore spazio");
  ok(leggiLetture("0.2 5\n0.4 6", nuovaProva()).errori[0].messaggio === "Separatore non riconosciuto: usare tabulatore o «;».", "DP: separatore spazio"); }

console.log(`ok riferimento-v102: ${n} controlli`);
