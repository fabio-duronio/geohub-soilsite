// Sintesi dei parametri stimati per strato, profili e quadro delle correlazioni (v1.0, scheda approvata il 15/12/2026, D1).
// Funzione pura, per l'interfaccia e per la sezione facoltativa del rapporto; nulla si salva. Tutte le voci restano in bozza.
// Per ogni strato e parametro: letture valide assegnate, numero di valori validi, media, s (n − 1), min, max (correla → aggrega),
// valore dagli ingressi medi (aggrega → correla), differenza, e motivi degli eventuali «—» con il loro conteggio.
import { assegnaLetture, fmt } from "./strati.js";
import { calcolaDescrittive } from "./statistiche.js";
import { righeCptm, datiProfiloCptm } from "./cptm.js";
import { datiColonna } from "./colonna.js";
import { tensioniLetture } from "../moduli/tensioni.js";
import { n60eLetture } from "../moduli/n60e.js";
import { drLetture, calcolaDr } from "../moduli/dr.js";
import { calcolaCN } from "../moduli/cn.js";
import { phiLetture, cuLetture, eLetture, mLetture, calcolaPhi, calcolaCu, calcolaE, calcolaMdp, fDaPI } from "../moduli/km1990.js";
import { cuCptmLetture, calcolaCuCptm } from "../moduli/cu-cptm.js";
import { cptmSabbieLetture, qcElettrica, calcolaDrCptm, calcolaPhiCptm, alfaSabbie, calcolaM, Q_C } from "../moduli/cptm-sabbie.js";

export const TITOLO_SINTESI = "Parametri stimati da correlazione (bozza)";
export const CONFERMA_STAMPA = "Ho verificato dati, applicabilità e risultati";
export const NOTA_SINTESI = "Correla → aggrega: statistiche dei valori di riga (n validi, media, s con divisore n − 1, min, max). " +
  "Aggrega → correla: parametro calcolato dagli ingressi medi delle stesse righe. La differenza è mostrata sempre; nessun valore caratteristico (NTC 2018, §6.2.2).";

// Categorie della tabella dei risultati (intestazioni di gruppo) e voci del profilo a scelta.
export const CATEGORIE = Object.freeze({ tensioni: "Tensioni", resistenza: "Resistenza", deformabilita: "Deformabilità", avvisi: "Avvisi" });
export const PARAMETRI_DP = Object.freeze([
  { id: "dr", etichetta: "Dr (%)", categoria: "resistenza" }, { id: "phi", etichetta: "φ′ (°)", categoria: "resistenza" },
  { id: "cu", etichetta: "c_u (kPa)", categoria: "resistenza" }, { id: "e", etichetta: "E′ (MPa)", categoria: "deformabilita" },
  { id: "m", etichetta: "M (MPa)", categoria: "deformabilita" }]);
export const PARAMETRI_CPTM = Object.freeze([
  { id: "dr", etichetta: "Dr (%)", categoria: "resistenza" }, { id: "phi", etichetta: "φ′ (°)", categoria: "resistenza" },
  { id: "cu", etichetta: "c_u (kPa)", categoria: "resistenza" }, { id: "m", etichetta: "M (MPa)", categoria: "deformabilita" }]);

// Quadro delle correlazioni (D1 c): grandezza, formula, fonte con equazione e pagina, ingressi, limiti e avvisi.
const KM = "Kulhawy & Mayne (1990), EPRI EL-6800";
export const QUADRO_DP = Object.freeze([
  ["Dr", "Dr = √[(N1)60,E / 60]", "Skempton (1986), Géotechnique 36(3), p. 444 e p. 446", "(N1)60,E = C_N·N60,E; C_N di Youd & Idriss (2001), eq. 9", "sabbie NC; avviso fuori da 0,35–0,85 e da 49–245 kPa"],
  ["φ′", "φ′ = tan⁻¹[N60,E / (12,2 + 20,3·σ′v0/pa)]^0,34", `${KM}, eq. 4-11, p. 4-14`, "N60,E, σ′v0", "terreni granulari; avviso sotto 2 m"],
  ["c_u", "c_u = 0,06·pa·N60,E", `${KM}, eq. 4-59, p. 4-53`, "N60,E", "terreni coesivi; correlazione debole"],
  ["E′", "E′ = k·pa·N60,E (k = 5, 10, 15)", `${KM}, eq. 5-26a–c, pp. 5-17 e 5-18`, "N60,E, caso dello strato", "sabbie; stima di primo ordine"],
  ["M", "M = f·pa·N60,E, f dalla Fig. 6-9", `${KM}, eq. 6-13, p. 6-8; Fig. 6-9, p. 6-9`, "N60,E, PI dello strato", "terreni coesivi; f interpolato solo tra PI 15 e 65; correlazione poco robusta"],
]);
export const QUADRO_CPTM = Object.freeze([
  ["q_c,E", "(q_c/pa)_E = 0,47·(q_c/pa)_M^1,19", `${KM}, App. B, Fig. B-5, p. B-5`, "q_c meccanica", "solo per Dr, φ′ e M delle sabbie; c_u e M dei coesivi restano su q_c meccanica; avviso fuori da q_c,M/pa 2–600"],
  ["Dr", "Dr² = (q_c,E/pa)/[305·Q_C·OCR^0,18·(σ′v0/pa)^0,5]", `${KM}, eq. 2-21c, p. 2-33`, "q_c,E, σ′v0, Q_C e OCR dello strato", "sabbie non invecchiate; avviso oltre il 100 %"],
  ["φ′", "φ′ = 17,6 + 11,0·log[(q_c,E/pa)/(σ′v0/pa)^0,5]", `${KM}, Fig. 4-17, p. 4-19`, "q_c,E, σ′v0", "sabbie; avviso fuori da 20–600 dell'ascissa"],
  ["c_u", "c_u = (q_c − σv0)/N_k", `${KM}, eq. 4-61, p. 4-55`, "q_c meccanica, σv0, N_k dello strato", "terreni coesivi; avviso per N_k fuori da 7–18"],
  ["M (sabbie)", "M = α·q_c,E; log α = 1,09 − 0,0075·Dr (OCR = 1) o 1,78 − 0,0122·Dr (OCR > 1)", `${KM}, eq. 5-29, p. 5-20; Fig. 5-16, p. 5-21`, "q_c,E, Dr, OCR", "scelta discreta della curva; avviso per 1 < OCR ≤ 1,5"],
  ["M (coesivi)", "M = α·q_c", `${KM}, eq. 6-14, p. 6-9`, "q_c meccanica, α dello strato", "α dichiarato; avviso fuori da 1–3"],
]);
export const INTESTAZIONE_QUADRO = Object.freeze(["Grandezza", "Formula", "Fonte", "Ingressi", "Campo e avvisi"]);

const f1 = (x) => (x === null || x === undefined ? "—" : (Math.abs(x) < 0.05 ? 0 : x).toFixed(1).replace(".", ",")); // niente «−0,0»
/** Celle della sintesi di un parametro per uno strato: n validi/n letture, media, s, min, max, aggrega → correla, differenza, motivi dei «—». */
export const celleSintesi = (v) => [`${v.n_validi}/${v.n_letture}`, f1(v.media), v.n_validi === 1 ? "non definita" : f1(v.s), f1(v.min), f1(v.max), f1(v.aggrega), f1(v.differenza),
  v.motivi.map((m) => `${m.motivo} (${m.conteggio})`).join("; ") || "—"];
export const INTESTAZIONE_SINTESI = ["Strato", "Intervallo (m)", "Natura", "Parametro", "n validi / letture", "Media", "s", "Min", "Max", "Aggrega → correla", "Differenza", "Motivi dei «—»"];

/** Righe della tabella di sintesi (una per strato e parametro), condivise con la stampa. */
export function righeSintesi(S) {
  return S.strati.flatMap((s) => S.parametri.map((q, k) => [k ? "" : s.id, k ? "" : `${fmt(s.z_da_m)}–${fmt(s.z_a_m)}`, k ? "" : (s.natura || "—"), q.etichetta, ...celleSintesi(s.voci[q.id])]));
}


const media = (v) => v.reduce((t, x) => t + x, 0) / v.length;

/** Righe per lettura comuni a DP e CPTM: { z, strato, valida (valida e assegnata o scelta), valori: {id: v}, motivi: {id: m}, ingressi }. */
function righe(p) {
  if (p.tipo_prova === "CPTM") {
    const R = righeCptm(p), T = tensioniLetture(p).righe, C = cuCptmLetture(p).righe, S = cptmSabbieLetture(p).righe;
    return R.map((r, i) => ({ z: r.z_m, strato: r.strato,
      valida: r.stato === "valida" && (r.assegnazione_stato === "assegnata" || r.assegnazione_stato === "scelta"),
      valori: { dr: S[i].dr === null ? null : 100 * S[i].dr, phi: S[i].phi, cu: C[i].cu, m: S[i].M },
      motivi: { dr: S[i].motivoDr, phi: S[i].motivoPhi, cu: C[i].motivo, m: S[i].motivoM },
      ingressi: { qc: r.qc_kPa, sv: T[i].sigma_v0, se: T[i].sigma_v0_eff, via_M: S[i].via_M } }));
  }
  const A = assegnaLetture(p).righe, T = tensioniLetture(p).righe, N = n60eLetture(p).righe;
  const D = drLetture(p).righe, F = phiLetture(p).righe, U = cuLetture(p).righe, E = eLetture(p).righe, M = mLetture(p).righe;
  return p.letture.map((r, i) => ({ z: r.z_m, strato: A[i].strato,
    valida: r.stato === "valida" && (A[i].stato_assegnazione === "assegnata" || A[i].stato_assegnazione === "scelta"),
    valori: { dr: D[i].valore === null ? null : 100 * D[i].valore, phi: F[i].valore, cu: U[i].valore, e: E[i].valore, m: M[i].valore },
    motivi: { dr: D[i].motivo, phi: F[i].motivo, cu: U[i].motivo, e: E[i].motivo, m: M[i].motivo },
    ingressi: { n60: N[i].valore, se: T[i].sigma_v0_eff } }));
}

/** Parametro dagli ingressi medi delle righe con valore (aggrega → correla); null se non calcolabile. */
function daIngressiMedi(p, id, s, R) {
  if (!R.length) return null;
  const m = (k) => media(R.map((r) => r.ingressi[k]));
  if (p.tipo_prova === "CPTM") {
    const qc = m("qc");
    if (id === "cu") return calcolaCuCptm(qc, m("sv"), s.N_k);
    if (id === "m" && R[0].ingressi.via_M === "coesivi") return calcolaM(s.alfa_M, qc);
    const qcE = qcElettrica(qc), se = m("se");
    if (id === "phi") return calcolaPhiCptm(qcE, se);
    const dr = calcolaDrCptm(qcE, se, Q_C[s.compressibilita], s.OCR);
    if (id === "dr") return 100 * dr;
    if (id === "m") return calcolaM(alfaSabbie(100 * dr, s.OCR === 1), qcE);
    return null;
  }
  const n60 = m("n60");
  if (id === "cu") return calcolaCu(n60);
  if (id === "e") return calcolaE(n60, s.caso_E);
  if (id === "m") return calcolaMdp(fDaPI(s.PI), n60);
  const se = m("se");
  if (id === "phi") return calcolaPhi(n60, se);
  if (id === "dr") { const cn = calcolaCN(se).valore; return cn === null ? null : 100 * calcolaDr(cn * n60, se).valore; }
  return null;
}

/** Sintesi completa: { parametri, strati: [{ id, z_da_m, z_a_m, natura, voci: { id: {...} } }], profili: [{ id, etichetta, punti }] }. */
export function sintesiParametri(p) {
  const parametri = p.tipo_prova === "CPTM" ? PARAMETRI_CPTM : PARAMETRI_DP;
  const R = righe(p);
  const strati = [...(p.strati ?? [])].sort((a, b) => a.z_da_m - b.z_da_m).map((s) => {
    const qui = R.filter((r) => r.valida && r.strato === s.id);
    const voci = Object.fromEntries(parametri.map(({ id }) => {
      const con = qui.filter((r) => r.valori[id] !== null && r.valori[id] !== undefined);
      const d = calcolaDescrittive(con.map((r) => r.valori[id]));
      const motivi = new Map();
      for (const r of qui) if (r.valori[id] === null || r.valori[id] === undefined) { const k = r.motivi[id] ?? "valore non calcolato"; motivi.set(k, (motivi.get(k) ?? 0) + 1); }
      const ag = con.length ? daIngressiMedi(p, id, s, con) : null;
      return [id, { n_letture: qui.length, n_validi: d.n, media: d.media, s: d.s, min: d.min, max: d.max,
        aggrega: ag, differenza: ag === null || d.media === null ? null : ag - d.media,
        motivi: [...motivi].map(([motivo, conteggio]) => ({ motivo, conteggio })) }];
    }));
    return { id: s.id, z_da_m: s.z_da_m, z_a_m: s.z_a_m, natura: s.natura ?? "", voci };
  });
  const profili = parametri.map(({ id, etichetta }) => ({ id, etichetta: `${etichetta.replace(")", ", bozza)")}`,
    punti: R.filter((r) => r.valori[id] !== null && r.valori[id] !== undefined).map((r) => ({ x: r.valori[id], y: r.z })) }));
  return { parametri, strati, profili, quadro: p.tipo_prova === "CPTM" ? QUADRO_CPTM : QUADRO_DP };
}

/** Asse z, strati e falda per i profili dei parametri (DP e CPTM). */
export function baseProfilo(p) {
  const base = datiProfiloCptm({ ...p, letture: p.tipo_prova === "CPTM" ? p.letture : [] });
  base.asseY.max = Math.max(base.asseY.max, Math.ceil(Math.max(1, ...(p.letture ?? []).map((r) => r.z_m ?? 0))));
  return base;
}

/** Sezione facoltativa del rapporto (D1–D2): null se non richiesta; { bloccata } senza la conferma di verifica. */
export function sezioneParametri(p, opz, numero, dichiarazioni) {
  if (!opz.parametri) return null;
  if (!opz.conferma) return { bloccata: `Stampa non disponibile: per includere i parametri stimati confermare «${CONFERMA_STAMPA}».` };
  const S = sintesiParametri(p);
  const base = baseProfilo(p);
  return { base, colonna: datiColonna(p), titolo: `${numero}. ${TITOLO_SINTESI}`, parametri: true, dichiarazioni, nota: NOTA_SINTESI,
    tabella: { intestazione: INTESTAZIONE_SINTESI, righe: righeSintesi(S) }, profili: S.profili,
    quadro: { intestazione: INTESTAZIONE_QUADRO, righe: S.quadro.map((r) => [...r]) },
    conferma: `Il redattore ha confermato in stampa: «${CONFERMA_STAMPA}». Esclusi R_pd e i passaggi intermedi (N_SPT,eq, N60,E, C_N, q_c,E).` };
}
