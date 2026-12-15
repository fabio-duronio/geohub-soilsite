// Sintesi per strato, quadro delle correlazioni e sezione facoltativa del rapporto (v1.0, D1–D2 con le correzioni del 15/12/2026).
// Casi interni dichiarati tali.
import assert from "node:assert/strict";
import { nuovaProvaCptm } from "../modello/cptm.js";
import { sintesiParametri, righeSintesi, INTESTAZIONE_SINTESI, QUADRO_CPTM, QUADRO_DP, CONFERMA_STAMPA, ingressiDichiarati } from "../modello/sintesi.js";
import { cptmSabbieLetture, qcElettrica, calcolaDrCptm } from "../moduli/cptm-sabbie.js";
import { datiStampa } from "../modello/stampa.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const rel = (a, b, m) => ok(typeof a === "number" && Math.abs(a - b) <= 0.01 * Math.abs(b), `${m}: ${a} ≠ ${b}`);
const p = nuovaProvaCptm(); p.id = "S1"; p.cantiere = "Esempio";
Object.assign(p.strumento, { tipo_punta: "con_manicotto", unita: "MPa" });
p.strati = [{ id: "1", z_da_m: 0, z_a_m: 3, natura: "sabbia", gamma_kN_m3: 18, gamma_sat_kN_m3: 20, note: "", compressibilita: "media", OCR: 1 },
  { id: "2", z_da_m: 3, z_a_m: 6, natura: "argilla", gamma_kN_m3: 18, gamma_sat_kN_m3: 19, note: "" }];
p.falda = { quota_m: null, non_rilevata: true, note: "" };
p.letture = [{ z_m: 1, qc: 5, fs: null, stato: "valida" }, { z_m: 2, qc: 6, fs: null, stato: "valida" }, { z_m: 4, qc: 1, fs: null, stato: "valida" }, { z_m: 5, qc: 1.2, fs: null, stato: "valida" }];
const S = sintesiParametri(p);
const s1 = S.strati[0].voci, s2 = S.strati[1].voci;
const R = cptmSabbieLetture(p).righe;
// correla → aggrega
ok(s1.dr.n_letture === 2 && s1.dr.n_validi === 2, "strato 1: 2 valori validi su 2 letture");
rel(s1.dr.media, 50 * (R[0].dr + R[1].dr), "media di Dr");
ok(s1.dr.min <= s1.dr.max && s1.dr.s > 0, "min, max, s");
// aggrega → correla dagli ingressi medi
rel(s1.dr.aggrega, 100 * calcolaDrCptm(qcElettrica(5500), (18 + 36) / 2, 1, 1), "Dr dagli ingressi medi");
rel(s1.dr.differenza, s1.dr.aggrega - s1.dr.media, "differenza");
// D1 (correzione): numero di valori validi e motivi dei «—»
ok(s2.dr.n_validi === 0 && s2.dr.motivi[0].conteggio === 2 && /compressibilità/.test(s2.dr.motivi[0].motivo), "strato 2: motivi dei «—» con conteggio: " + JSON.stringify(s2.dr.motivi));
ok(s2.cu.n_validi === 0 && /N_k/.test(s2.cu.motivi[0].motivo), "c_u senza N_k: motivo");
ok(s2.m.n_validi === 0 && /α/.test(s2.m.motivi[0].motivo), "M coesivi senza α: motivo");
const T = righeSintesi(S);
ok(INTESTAZIONE_SINTESI.includes("n validi / letture") && INTESTAZIONE_SINTESI.includes("Motivi dei «—»"), "intestazione della sintesi");
ok(T[0][4] === "2/2" && T.some((r) => r[4] === "0/2" && /\(2\)/.test(r[11])), "celle: validi/letture e motivi con conteggio");
// A1 nel quadro delle correlazioni (correzione)
ok(/solo per Dr, φ′ e M delle sabbie/.test(QUADRO_CPTM[0][4]) && /c_u e M dei coesivi restano su q_c meccanica/.test(QUADRO_CPTM[0][4]), "quadro: ambito della conversione");
ok(QUADRO_DP.some((r) => r[0] === "M" && /solo tra PI 15 e 65/.test(r[4])), "quadro DP: M e campo di PI");
ok(S.profili.map((x) => x.id).join() === "dr,phi,cu,m", "profili CPTM");
// D1–D2: rapporto
const d0 = datiStampa(p, { dataStampa: "15/12/2026" });
ok(!d0.bloccata && !d0.sezioni.some((x) => x.parametri), "di default nessuna sezione dei parametri");
const d1 = datiStampa(p, { dataStampa: "15/12/2026", parametri: true });
ok(d1.bloccata?.includes(CONFERMA_STAMPA), "senza conferma: stampa bloccata con il motivo");
const d2 = datiStampa(p, { dataStampa: "15/12/2026", parametri: true, conferma: true });
const sp = d2.sezioni.at(-1);
ok(sp.parametri && sp.titolo === "9. Parametri stimati da correlazione (bozza)" && sp.dichiarazioni.length === 2, "sezione 9 con due dichiarazioni");
ok(!JSON.stringify(sp).includes("R_pd (") && /Esclusi R_pd/.test(sp.conferma), "R_pd esclusa, dichiarato");
ok(sp.profili.length === 4 && sp.quadro.righe.length === QUADRO_CPTM.length, "profili e quadro in stampa");
// audit del 15/12/2026, voce 1: avvisi delle letture nella sintesi (argilla: avviso sui coesivi per Dr e φ′)
ok(INTESTAZIONE_SINTESI.at(-1) === "Avvisi (letture)", "colonna «Avvisi (letture)»");
ok(s2.phi.avvisi.some((a) => /limo, argilla o torba/.test(a.avviso) && a.conteggio === 2), "avviso coesivi su φ′ dello strato 2 con conteggio: " + JSON.stringify(s2.phi.avvisi));
ok(T.some((r) => r[3] === "φ′ (°)" && /limo, argilla o torba.*\(2\)/.test(r[12])), "celle: avvisi con conteggio");
// voce 2: ingressi dichiarati per strato in stampa
const ing = sp.ingressi;
ok(ing.intestazione.includes("Q_C") && ing.intestazione.includes("Curva α sabbie") && ing.intestazione.includes("Motivazione di α"), "ingressi CPTM: intestazione");
ok(ing.righe[0][3] === "media (1)" && ing.righe[0][4] === "1" && ing.righe[0][5] === "NC (OCR = 1)", "ingressi CPTM: Q_C, OCR, curva: " + JSON.stringify(ing.righe[0]));
// profili interrotti dove manca il valore (migliorie)
ok(S.profili.find((x) => x.id === "cu").punti.every((q) => q === null || q.y >= 3), "profilo di c_u solo nello strato con valori");
console.log(`ok sintesi (${n} controlli)`);
