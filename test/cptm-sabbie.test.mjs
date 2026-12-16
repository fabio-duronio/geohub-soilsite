// Dr, φ′ e M da CPTM e M da DP (v1.0, scheda approvata il 15/12/2026, A1–A5, B1–B2, correzione F).
// Casi interni dichiarati tali, calcolati a mano dalle formule di Kulhawy & Mayne (1990), EPRI EL-6800: nessun valore è
// preso da un esempio pubblicato. Tolleranze (correzione F): ±1 % su q_c,E, Dr, φ′, α e M; ±0,1 MPa su M finale.
import assert from "node:assert/strict";
import { nuovaProvaCptm, validaCptm } from "../modello/cptm.js";
import { nuovaProva, valida, serializza, deserializza } from "../modello/prova.js";
import { qcElettrica, calcolaDrCptm, calcolaPhiCptm, alfaSabbie, calcolaM, cptmSabbieLetture, copiaNelSuccessivo, PA,
  AVVISO_SENZA_SABBIA, AVVISO_NATURA_IGNOTA, MOTIVO_M_DR_OLTRE, MOTIVO_SV_ZERO,
  AVVISO_OCR_SALTO, AVVISO_COESIVO, AVVISO_DR_LIMITE, DICHIARAZIONE_CPTM_SABBIE } from "../moduli/cptm-sabbie.js";
import { fDaPI, calcolaMdp, mLetture, CURVA_F_PI, motivoPiFuori } from "../moduli/km1990.js";
import { cuCptmLetture } from "../moduli/cu-cptm.js";
import { coloreRetino, COLORI_GENESI } from "../modello/genesi.js";
import { datiColonna } from "../modello/colonna.js";
import { datiStampa } from "../modello/stampa.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const rel = (a, b, m) => ok(typeof a === "number" && Math.abs(a - b) <= 0.01 * Math.abs(b), `${m}: ${a} ≠ ${b} (±1 %)`);
const abs = (a, b, t, m) => ok(typeof a === "number" && Math.abs(a - b) <= t, `${m}: ${a} ≠ ${b} (±${t})`);

// 1. Esempio della scheda (F): q_c = 5 MPa, σ′v0 = 100 kPa, Q_C media, OCR 1. Valori di riferimento a mano, non arrotondati
//    come nella scheda: q_c,E 4929,5 kPa, Dr 40,07 %, φ′ 36,19°, α 6,158, M 30,36 MPa.
const qcE = qcElettrica(5000);
rel(qcE, 4929.5, "q_c,E = 4,93 MPa");
rel(qcE, PA * 0.47 * (5000 / PA) ** 1.19, "q_c,E = formula della Fig. B-5");
const dr = calcolaDrCptm(qcE, 100, 1.0, 1);
rel(100 * dr, 40.07, "Dr = 40,1 %");
rel(calcolaPhiCptm(qcE, 100), 36.19, "φ′ = 36,2°");
const a = alfaSabbie(100 * dr, true);
rel(a, 6.158, "α (NC) = 6,16");
rel(calcolaM(a, qcE), 30.36, "M = 30,4 MPa (±1 %)");
abs(calcolaM(a, qcE), 30.4, 0.1, "M finale ±0,1 MPa");
// curva OC, Q_C bassa e alta, OCR > 1: casi interni a mano
rel(alfaSabbie(50, false), 10 ** (1.78 - 0.61), "α (OC) con Dr 50 %");
rel(calcolaDrCptm(qcE, 100, 1.09, 2), Math.sqrt((qcE / PA) / Math.sqrt(100 / PA) / (305 * 1.09 * 2 ** 0.18)), "Dr con Q_C bassa e OCR 2");

// 2. Esempio DP (F, tabella rifatta dopo l'audit e approvata il 15/12/2026): N60,E = 10, PI 30 → f = 4,68, M ≈ 4,74 MPa
//    (riferimento indipendente del revisore: 4,76 MPa con f ≈ 4,7)
ok(fDaPI(30) === 4.68, "f(PI 30) = 4,68 dalla Fig. 6-9");
abs(calcolaMdp(fDaPI(30), 10), 4.74, 0.1, "M DP finale ±0,1 MPa");
rel(calcolaMdp(fDaPI(30), 10), 4.74, "M DP ±1 %");
abs(calcolaMdp(fDaPI(30), 10), 4.76, 0.1, "M DP entro 0,1 MPa dal riferimento del revisore");
// B2: interpolazione lineare solo tra 15 e 65; fuori nessun valore; il valore mostrato è quello usato
rel(fDaPI(16), 6.75 + (5.96 - 6.75) * (1 / 2.5), "f(PI 16) interpolato tra 15 e 17,5");
ok(fDaPI(15) === 6.75 && fDaPI(65) === 4.22, "estremi della curva");
ok(fDaPI(14.9) === null && fDaPI(65.1) === null && fDaPI(null) === null, "fuori da 15–65 nessun f");
ok(CURVA_F_PI.length === 12 && CURVA_F_PI.every(([, f], i, a) => !i || f < a[i - 1][1]), "dodici punti, f decrescente");

// 3. Per lettura in una prova CPTM
const base = () => {
  const p = nuovaProvaCptm(); p.id = "CPTM-sabbie";
  Object.assign(p.strumento, { tipo_punta: "con_manicotto", unita: "MPa" });
  p.strati = [{ id: "1", z_da_m: 0, z_a_m: 4, natura: "sabbia", gamma_kN_m3: 18, gamma_sat_kN_m3: 20, note: "", compressibilita: "media", OCR: 1 },
    { id: "2", z_da_m: 4, z_a_m: 8, natura: "argilla limosa", gamma_kN_m3: 18, gamma_sat_kN_m3: 19, note: "",
      alfa_M: 2, alfa_M_origine: "da_letteratura", alfa_M_motivazione: "caso interno", N_k: 15, N_k_origine: "da_letteratura", N_k_motivazione: "caso interno" }];
  p.falda = { quota_m: null, non_rilevata: true, note: "" };
  p.letture = [{ z_m: 1, qc: 5, fs: null, stato: "valida" }, { z_m: 5, qc: 1.2, fs: null, stato: "valida" }, { z_m: 6, qc: null, fs: null, stato: "mancante" }];
  return p;
};
let p = base();
ok(validaCptm(p).length === 0, "prova valida: " + validaCptm(p));
let R = cptmSabbieLetture(p).righe;
// riga 1: σ′v0 = 18 kPa (falda non rilevata)
rel(R[0].qcE, qcElettrica(5000), "riga 1: q_c,E");
rel(R[0].dr, calcolaDrCptm(qcElettrica(5000), 18, 1, 1), "riga 1: Dr");
rel(R[0].phi, calcolaPhiCptm(qcElettrica(5000), 18), "riga 1: φ′");
ok(R[0].via_M === "sabbie", "riga 1: via sabbie");
rel(R[0].M, calcolaM(alfaSabbie(100 * R[0].dr, true), qcElettrica(5000)), "riga 1: M sabbie su q_c,E");
ok(R[0].avviso?.includes("Dr oltre il 100 %") || R[0].dr <= 1, "riga 1: Dr oltre il 100 % segnalato se capita");
// riga 2: coesivo, M su q_c meccanica (A5); c_u invariata su q_c meccanica (A1)
ok(R[1].via_M === "coesivi" && R[1].M === 2 * 1200 / 1000, "riga 2: M coesivi = α·q_c meccanica: " + R[1].M);
ok(R[1].avviso.includes(AVVISO_COESIVO), "riga 2: avviso Dr, φ′ su coesivi");
const C = cuCptmLetture(p).righe;
const sv = 4 * 18 + 1 * 18;
rel(C[1].cu, (1200 - sv) / 15, "c_u su q_c meccanica, non convertita");
ok(R[2].dr === null && R[2].motivoDr.includes("mancante"), "riga 3: «—» con il motivo");
// A4: salto α per 1 < OCR ≤ 1,5
p = base(); p.strati[0].OCR = 1.3; R = cptmSabbieLetture(p).righe;
ok(R[0].avviso.includes(AVVISO_OCR_SALTO), "avviso OCR 1,3");
rel(R[0].M, calcolaM(alfaSabbie(100 * R[0].dr, false), qcElettrica(5000)), "OCR > 1: curva OC");
p.strati[0].OCR = 1.6; ok(!cptmSabbieLetture(p).righe[0].avviso?.includes(AVVISO_OCR_SALTO), "nessun avviso con OCR 1,6");
// Q_C o OCR mancanti: «—» con il motivo; φ′ resta
p = base(); delete p.strati[0].compressibilita; R = cptmSabbieLetture(p).righe;
ok(R[0].dr === null && /compressibilità/.test(R[0].motivoDr) && R[0].phi !== null && R[0].M === null, "senza Q_C: Dr e M «—», φ′ calcolato");
p = base(); delete p.strati[1].alfa_M_motivazione; R = cptmSabbieLetture(p).righe;
ok(R[1].M === null && /motivazione di α/.test(R[1].motivoM), "α senza motivazione: «—»");
p = base(); p.strati[1].alfa_M = 5; ok(cptmSabbieLetture(p).righe[1].avviso.includes("fuori da 1–3"), "avviso α fuori da 1–3");
// audit del 15/12/2026: ghiaia senza sabbia (voce 5), Dr > 100 % (voce 6), σ′v0 = 0 (voce 9), rapporto α OC/NC (voce 10), campo B-5 (voce 4)
p = base(); p.strati[0].natura = "ghiaia"; R = cptmSabbieLetture(p).righe;
ok(R[0].avvisoDr.includes(AVVISO_SENZA_SABBIA) && R[0].avvisoPhi.includes(AVVISO_SENZA_SABBIA), "ghiaia: avviso senza sabbia");
p = base(); p.strati[0].natura = "riporto"; R = cptmSabbieLetture(p).righe;
ok(R[0].avvisoPhi.includes(AVVISO_NATURA_IGNOTA) && R[0].M === null, "natura non riconosciuta: avviso su φ′, M «—»");
p = base(); p.letture[0].qc = 40; R = cptmSabbieLetture(p).righe;
ok(R[0].dr > 1 && R[0].M === null && R[0].motivoM === MOTIVO_M_DR_OLTRE, "Dr > 100 %: M «—» con motivo");
ok(R[0].avvisoDr.includes("fuori da 5–300") === (40000 / PA > 300), "avviso B-5 sul campo dei dati 5–300");
p = base(); p.letture[0].qc = 0.4; ok(cptmSabbieLetture(p).righe[0].avvisoDr?.includes("fuori da 5–300"), "q_c,M/pa < 5: avviso B-5");
p = base(); p.falda = { quota_m: 0, non_rilevata: false, note: "" }; p.letture[0].z_m = 0; R = cptmSabbieLetture(p).righe;
ok(R[0].motivoDr === MOTIVO_SV_ZERO && R[0].motivoPhi === MOTIVO_SV_ZERO, "σ′v0 = 0: motivo del piano campagna");
p = base(); p.strati[0].OCR = 1.2; R = cptmSabbieLetture(p).righe;
const rap = alfaSabbie(100 * R[0].dr, false) / alfaSabbie(100 * R[0].dr, true);
ok(R[0].avvisoM.includes("α_OC/α_NC ≈ " + String(Math.round(rap * 100) / 100).replace(".", ",")) && R[0].curva === "OC", "avviso con il rapporto α_OC/α_NC: " + R[0].avvisoM);
rel(alfaSabbie(40.07, false) / alfaSabbie(40.07, true), 3.20, "caso F: α_OC/α_NC ≈ 3,2");
// validazione dei nuovi campi
p = base(); p.strati[0].OCR = 0.8; p.strati[0].compressibilita = "x"; p.strati[1].genesi = "glaciale";
const e = validaCptm(p).join(" | ");
ok(/OCR/.test(e) && /compressibilita/.test(e) && /genesi/.test(e), "errori di validazione: " + e);
// copia nel successivo
p = base(); p.strati[0].genesi = "fluviale"; ok(copiaNelSuccessivo(p, "1") === "2" && p.strati[1].compressibilita === "media" && p.strati[1].OCR === 1 && p.strati[1].genesi === "fluviale", "copia nel successivo");
ok(copiaNelSuccessivo(p, "2") === null, "ultimo strato: nessuna copia");
for (const f of ["Fig. B-5", "eq. 2-21c", "Fig. 4-17", "eq. 5-29", "Fig. 5-16", "eq. 6-14", "c_u e M dei terreni coesivi restano su q_c meccanica", "scelta discreta", "correlazioni in catena", "frantumazione dei granuli"])
  ok(DICHIARAZIONE_CPTM_SABBIE.includes(f), `dichiarazione contiene «${f}»`);

// 4. M per la DP per lettura
const dp = nuovaProva();
Object.assign(dp.strumento, { classe: "DPSH-B", m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2, m_aste_per_m_kg_m: 6, lunghezza_aste_m: 1, m_incudine_guida_kg: 18, E_R_percento: 60, E_R_origine: "dichiarato", E_R_motivazione: "caso interno" });
dp.strati = [{ id: "1", z_da_m: 0, z_a_m: 0.4, natura: "argilla", gamma_kN_m3: 19, gamma_sat_kN_m3: 20, note: "", caso_E: null, PI: 30 },
  { id: "2", z_da_m: 0.4, z_a_m: 4, natura: "sabbia", gamma_kN_m3: 19, gamma_sat_kN_m3: 20, note: "", caso_E: null }];
dp.falda = { quota_m: null, non_rilevata: true, note: "" };
dp.letture = [0.2, 0.4, 0.6].map((z) => ({ z_m: z, N: 10, Nr: 0, stato: "valida" }));
ok(valida(dp).length === 0, "prova DP valida: " + valida(dp));
let M = mLetture(dp).righe;
ok(M[0].valore !== null && M[0].f === 4.68, "M DP calcolato con f = 4,68: " + JSON.stringify(M[0]));
ok(M[2].valore === null && /E′/.test(M[2].motivo), "sabbia: M «—» con rinvio a E′");
dp.strati[0].PI = 70; ok(mLetture(dp).righe[0].motivo === motivoPiFuori(70), "PI 70: «—» con motivo");
delete dp.strati[0].PI; M = mLetture(dp).righe; ok(M[0].valore === null && /PI non dichiarato/.test(M[0].avviso), "PI mancante: avviso");
dp.strati[0].PI = "x"; ok(valida(dp).some((x) => /PI/.test(x)), "PI non numerico: errore");
dp.strati[0].PI = 30; dp.strati[0].genesi = "lacustre";
ok(deserializza(serializza(dp)).strati[0].genesi === "lacustre", "genesi e PI salvati nel file");
const dS = datiStampa(dp, { dataStampa: "15/12/2026" }); // v1.0.4: parametri inclusi per impostazione
ok(dS.sezioni[1].righe.some(([k, v]) => k === "E_R del penetrometro (%)" && v === "60") && dS.sezioni[1].righe.some(([k, v]) => k === "Motivazione di E_R" && v === "caso interno"), "E_R in Strumento (audit, voce 2)");
const ingDp = dS.sezioni.find((x) => x.parametri).ingressi;
ok(ingDp.intestazione.includes("f usato (Fig. 6-9)") && ingDp.righe[0][3] === "30" && ingDp.righe[0][4] === fDaPI(30).toFixed(2).replace(".", ","), "ingressi DP: PI e f usato: " + JSON.stringify(ingDp.righe[0]));

// 5. Colori CARG (C1–C2)
ok(coloreRetino("S", "marino").colore === COLORI_GENESI.marino && !coloreRetino("S", "marino").mancante, "S marino colorato");
ok(coloreRetino("T", "fluviale").mancante && coloreRetino("T", "fluviale").colore === "#000000", "T fluviale: nero, segnalato");
ok(!coloreRetino("B", "lacustre").mancante && coloreRetino("BG/GB", "marino").colore === COLORI_GENESI.marino, "blocchi colorati per genesi (SVG della libreria, audit del 15/12/2026)");
ok(coloreRetino("B", "eolico").mancante, "B eolico: assente nella libreria, nero");
ok(coloreRetino("A", "eolico").mancante && !coloreRetino("GS/SG", "eolico").mancante, "eolico solo G, S, L, GS, SL");
ok(coloreRetino("S", undefined).colore === "#000000" && !coloreRetino("S", undefined).mancante, "senza genesi: nero, nessun avviso");
const col = datiColonna({ strati: [{ id: "1", z_da_m: 0, z_a_m: 1, natura: "torba", genesi: "fluviale" }, { id: "2", z_da_m: 1, z_a_m: 2, natura: "sabbia", genesi: "marino" }], falda: {} });
ok(col.legenda[0].testo.includes("non colorata") && col.legenda[1].colore === COLORI_GENESI.marino && col.legenda[1].testo.includes("marino"), "legenda: " + JSON.stringify(col.legenda));
console.log(`ok cptm-sabbie e M DP (${n} controlli)`);
