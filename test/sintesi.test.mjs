// Sintesi per strato, quadro delle correlazioni e sezione facoltativa del rapporto (v1.0, D1–D2 con le correzioni del 15/12/2026).
// Casi interni dichiarati tali.
import assert from "node:assert/strict";
import { nuovaProvaCptm } from "../modello/cptm.js";
import { sintesiParametri, righeSintesi, INTESTAZIONE_SINTESI, QUADRO_CPTM, QUADRO_DP, AVVERTENZA_PARAMETRI, ingressiDichiarati, raggruppaAvvisi } from "../modello/sintesi.js";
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
// v1.0.4 (scheda approvata il 16/12/2026): sezione inclusa per impostazione, senza conferma; esclusa con parametri: false
const d0 = datiStampa(p, { dataStampa: "15/12/2026", parametri: false });
ok(!d0.bloccata && !d0.sezioni.some((x) => x.parametri), "con parametri: false nessuna sezione dei parametri");
const d2 = datiStampa(p, { dataStampa: "15/12/2026" });
ok(!d2.bloccata, "nessuna conferma richiesta");
const sp = d2.sezioni.find((x) => x.parametri);
ok(sp.avvertenza === AVVERTENZA_PARAMETRI && /NTC 2018, §6\.2\.2/.test(sp.avvertenza) && /calcolabili con avvertenza/.test(sp.avvertenza), "avvertenza in testa alla sezione");
ok(d2.sezioni.at(-1).differenze && d2.sezioni.at(-1).titolo === "10. Differenze attese rispetto ad altri programmi", "CPTM: differenze attese in fondo (sezione 10)");
ok(sp.parametri && sp.titolo === "9. Parametri stimati da correlazione" && sp.dichiarazioni.length === 2, "sezione 9 con due dichiarazioni");
ok(!JSON.stringify(sp).includes("R_pd (") && /passaggi intermedi/.test(sp.conferma), "passaggi intermedi esclusi, dichiarato");
ok(sp.profili.length === 4 && sp.quadro.righe.length === QUADRO_CPTM.length, "profili e quadro in stampa");
// audit del 15/12/2026, voce 1: avvisi delle letture nella sintesi (argilla: avviso sui coesivi per Dr e φ′)
ok(INTESTAZIONE_SINTESI.at(-1) === "Avvisi (letture)", "colonna «Avvisi (letture)»");
ok(s2.phi.avvisi.some((a) => /limo, argilla o torba/.test(a.avviso) && a.conteggio === 2), "avviso coesivi su φ′ dello strato 2 con conteggio: " + JSON.stringify(s2.phi.avvisi));
ok(T.some((r) => r[3] === "φ′ (°)" && /limo, argilla o torba.*\(2\)/.test(r[12])), "celle: avvisi con conteggio");
// voce 2: ingressi dichiarati per strato in stampa
const ing = sp.ingressi;
ok(ing.intestazione.includes("Q_C") && ing.intestazione.includes("Curva α sabbie") && ing.intestazione.includes("Motivazione di α"), "ingressi CPTM: intestazione");
ok(ing.righe[0][3] === "media (1,00)" && ing.righe[0][4] === "1" && ing.righe[0][5] === "NC (OCR = 1)", "ingressi CPTM: Q_C, OCR, curva: " + JSON.stringify(ing.righe[0]));
// profili interrotti dove manca il valore (migliorie)
ok(S.profili.find((x) => x.id === "cu").punti.every((q) => q === null || q.y >= 3), "profilo di c_u solo nello strato con valori");
// N3 (secondo audit): curva NC/OC solo negli strati sabbiosi; Q_C con due decimali
ok(ing.righe[1][5] === "— (via coesivi)", "ingressi: strato coesivo senza curva NC/OC: " + ing.righe[1][5]);
const p3 = JSON.parse(JSON.stringify(p)); p3.strati[0].compressibilita = "alta"; p3.strati[1].compressibilita = "bassa";
const r3 = ingressiDichiarati(p3).righe; ok(r3[0][3] === "alta (0,91)" && r3[1][3] === "bassa (1,09)", "Q_C 0,91 e 1,09");
// N1 (secondo audit): avvisi numerici raggruppati per tipo con campo dei valori; il totale non cambia
const el = ["φ′: (q_c/pa)/(σ′v0/pa)^0,5 = 12 fuori da 20–600, campo dei dati della Fig. 4-17", "φ′: (q_c/pa)/(σ′v0/pa)^0,5 = 10,56 fuori da 20–600, campo dei dati della Fig. 4-17",
  "φ′: (q_c/pa)/(σ′v0/pa)^0,5 = 11,79 fuori da 20–600, campo dei dati della Fig. 4-17", "M: 1 < OCR ≤ 1,5, curva OC: α_OC/α_NC ≈ 3,17 a questo Dr", "M: 1 < OCR ≤ 1,5, curva OC: α_OC/α_NC ≈ 3,22 a questo Dr",
  "φ′: z < 2 m, correlazione da non usare", "φ′: z < 2 m, correlazione da non usare", "N = 0: avanzamento senza colpi"];
const g = raggruppaAvvisi(el);
ok(g.reduce((t, x) => t + x.conteggio, 0) === el.length, "raggruppamento: totale degli avvisi invariato");
ok(g.length === 4 && g[0].avviso === "φ′: (q_c/pa)/(σ′v0/pa)^0,5 fuori da 20–600, campo dei dati della Fig. 4-17, valori 10,56–12" && g[0].conteggio === 3, "avviso numerico raggruppato: " + JSON.stringify(g[0]));
ok(g[1].avviso.endsWith("valori 3,17–3,22") && g[1].conteggio === 2 && g.some((x) => x.avviso === "N = 0: avanzamento senza colpi"), "rapporto α e avvisi non numerici invariati: " + JSON.stringify(g));
// sui dati della prova: totale degli avvisi della sintesi = frammenti di avviso delle letture con valore, per strato e parametro
const RS = cptmSabbieLetture(p).righe, chiave = { dr: ["dr", "avvisoDr"], phi: ["phi", "avvisoPhi"], m: ["M", "avvisoM"] };
for (const st of S.strati) for (const [id, [kv, ka]] of Object.entries(chiave)) {
  const attesi = RS.filter((r) => r.strato === st.id && r[kv] !== null).flatMap((r) => String(r[ka] ?? "").split(" · ").filter(Boolean)).length;
  ok(st.voci[id].avvisi.reduce((t, x) => t + x.conteggio, 0) === attesi, `strato ${st.id}, ${id}: totale avvisi invariato (${attesi})`);
}
console.log(`ok sintesi (${n} controlli)`);
