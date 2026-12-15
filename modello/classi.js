// Valori nominali delle classi DP (specifica approvata il 13/12/2026, claude/soilsite-classe-nominali-specifica.md).
// Fonte: EN ISO 22476-2:2005, Tab. 1, p. 6 (edizione consultata). A1:2011 non consultato; nessun valore di calcolo o
// riferimento di test della release dipende dall'emendamento.
// Unità SI: maglio in kg, caduta in m (500 mm = 0,50 m), area in m² (10 cm² = 0,0010 m²).
// Incudine e guida, aste per metro: solo massimi di classe, mai compilati (la massa reale dipende dall'attrezzatura).
// Angolo della punta, lunghezza delle aste e passo: mai compilati (passo non univoco per la DPSH).
// v1.0.2 (audit 4, D4/M8, D2): avvisi non bloccanti, solo con classe EN dichiarata e senza preset AGI 1977:
//   passo diverso dall'intervallo di conteggio della classe (0,10 m DPL, DPM, DPH; 0,10 o 0,20 m DPSH; §5.3, p. 7);
//   angolo della punta diverso da 90° (Tab. 1, «90° Cone», p. 6); letture fuori dal campo normale (§5.3, p. 8): N10 da 3 a 50
//   per DPL, DPM, DPH contate ogni 0,10 m; N20 da 5 a 100 per DPSH-A e DPSH-B contate ogni 0,20 m. Per la DPSH contata ogni 0,10 m
//   nessun controllo (audit 5, R2): il §5.3 non dà un campo N10 per la DPSH; l'Allegato E è informativo.
// Passo di calcolo (D2): entro 1 mm dal passo della classe si usa il passo della classe; altrimenti il passo dichiarato.
const c = (m_kg, toll_m_kg, h_m, toll_h_m, A_m2, max_incudine_kg, max_aste_kg_m) =>
  Object.freeze({ m_kg, toll_m_kg, h_m, toll_h_m, A_m2, max_incudine_kg, max_aste_kg_m });
export const CLASSI_DP = Object.freeze({
  DPL: c(10, 0.1, 0.5, 0.01, 0.0010, 6, 3),
  DPM: c(30, 0.3, 0.5, 0.01, 0.0015, 18, 6),
  DPH: c(50, 0.5, 0.5, 0.01, 0.0015, 18, 6),
  "DPSH-A": c(63.5, 0.5, 0.5, 0.01, 0.0016, 18, 6),
  "DPSH-B": c(63.5, 0.5, 0.75, 0.02, 0.0020, 30, 8),
});
export const RIF_CLASSI = "EN ISO 22476-2:2005, Tab. 1, p. 6";
import { entroTolleranza } from "./tolleranze.js";
export const PASSI_CLASSE = Object.freeze({ DPL: [0.1], DPM: [0.1], DPH: [0.1], "DPSH-A": [0.1, 0.2], "DPSH-B": [0.1, 0.2] });
export const RIF_PASSO = "EN ISO 22476-2:2005, §5.3, p. 7";
export const RIF_CAMPO = "EN ISO 22476-2:2005, §5.3, p. 8";
export const RIF_PUNTA = "EN ISO 22476-2:2005, Tab. 1, p. 6";
// campo normale per classe e intervallo di conteggio (§5.3, p. 8); DPSH contata ogni 0,10 m: nessun campo
const N10 = { nome: "N10", min: 3, max: 50 }, N20 = { nome: "N20", min: 5, max: 100 };
const CAMPO = Object.freeze({ DPL: { "0.1": N10 }, DPM: { "0.1": N10 }, DPH: { "0.1": N10 }, "DPSH-A": { "0.2": N20 }, "DPSH-B": { "0.2": N20 } });
const EPS = 1e-9;
const num = (x) => typeof x === "number" && Number.isFinite(x);
const v = (x) => String(x).replace(".", ",");

/** Valori da applicare con il pulsante: solo maglio, caduta e area; l'etichetta del preset si azzera. */
export function valoriNominali(classe) {
  const k = classe && Object.hasOwn(CLASSI_DP, classe) ? CLASSI_DP[classe] : null;
  return k ? { m_maglio_kg: k.m_kg, h_caduta_m: k.h_m, A_punta_m2: k.A_m2, preset: null } : null;
}

const classeEN = (s) => (s?.classe && Object.hasOwn(CLASSI_DP, s.classe) && s.preset !== "AGI 1977" ? s.classe : null);

/** Passo usato nei calcoli (D2): passo della classe se il dichiarato è entro 1 mm, altrimenti il dichiarato; null se assente. */
export function passoDiCalcolo(s) {
  if (!num(s?.passo_m)) return null;
  const c = classeEN(s);
  return (c && PASSI_CLASSE[c].find((x) => entroTolleranza(x, s.passo_m))) ?? s.passo_m;
}

/** Strumento con il passo di calcolo al posto del dichiarato (per β e N_SPT,eq). */
export const strumentoDiCalcolo = (s) => (s && num(s.passo_m) ? { ...s, passo_m: passoDiCalcolo(s) } : s);

/** Avvisi sulle letture fuori dal campo normale della classe (M8): uno solo, con conteggio e profondità. */
export function avvisiCampoNormale(p) {
  const s = p?.strumento, c = classeEN(s), passo = passoDiCalcolo(s);
  const k = c && passo !== null ? CAMPO[c][String(passo)] : undefined;
  if (!k) return [];
  const fuori = (p.letture ?? []).filter((r) => r.stato === "valida" && num(r.N) && (r.N < k.min || r.N > k.max));
  if (!fuori.length) return [];
  const z = fuori.slice(0, 8).map((r) => v(r.z_m)).join("; ") + (fuori.length > 8 ? "; …" : "");
  const quante = fuori.length === 1 ? "1 lettura" : `${fuori.length} letture`;
  return [`${quante} con ${k.nome} fuori dal campo normale ${k.min}–${k.max} della classe ${c} (${RIF_CAMPO}): z = ${z} m.`];
}

/** Avvisi non bloccanti: maglio e caduta fuori dalla tolleranza della classe (limiti compresi), passo e angolo della punta
 *  diversi da quelli della classe (v1.0.2). Nessun avviso con preset AGI 1977. */
export function avvisiClasse(s) {
  const k = s?.classe && Object.hasOwn(CLASSI_DP, s.classe) ? CLASSI_DP[s.classe] : null;
  if (!k || s.preset === "AGI 1977") return [];
  const av = [];
  if (num(s.passo_m) && !PASSI_CLASSE[s.classe].some((x) => entroTolleranza(x, s.passo_m)))
    av.push(`Passo ${v(s.passo_m)} m diverso dall'intervallo di conteggio della classe ${s.classe} (${PASSI_CLASSE[s.classe].map((x) => v(x.toFixed(2))).join(" o ")} m; ${RIF_PASSO}): il calcolo usa il passo dichiarato.${entroTolleranza(s.passo_m, 0.3) ? " Per un penetrometro con tratti di 30 cm usare il preset AGI 1977 o «nessuna classe»." : ""}`);
  if (num(s.angolo_punta_deg) && Math.abs(s.angolo_punta_deg - 90) > EPS)
    av.push(`Angolo della punta ${v(s.angolo_punta_deg)}° diverso da quello della classe ${s.classe} (90°; ${RIF_PUNTA}).`);
  if (num(s.m_maglio_kg) && Math.abs(s.m_maglio_kg - k.m_kg) > k.toll_m_kg + EPS)
    av.push(`Massa del maglio ${v(s.m_maglio_kg)} kg fuori dalla tolleranza della classe ${s.classe} (${v(k.m_kg)} ± ${v(k.toll_m_kg)} kg; ${RIF_CLASSI}).`);
  if (num(s.h_caduta_m) && Math.abs(s.h_caduta_m - k.h_m) > k.toll_h_m + EPS)
    av.push(`Altezza di caduta ${v(s.h_caduta_m)} m fuori dalla tolleranza della classe ${s.classe} (${v(k.h_m.toFixed(2))} ± ${v(k.toll_h_m)} m; ${RIF_CLASSI}).`);
  return av;
}
