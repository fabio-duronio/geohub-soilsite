// Valori nominali delle classi DP (specifica approvata il 13/12/2026, claude/soilsite-classe-nominali-specifica.md).
// Fonte: EN ISO 22476-2:2005+A1:2011, Tab. 1 (p. 6). L'A1:2011 non modifica maglio, caduta, area né i massimi di incudine e aste.
// Unità SI: maglio in kg, caduta in m (500 mm = 0,50 m), area in m² (10 cm² = 0,0010 m²).
// Incudine e guida, aste per metro: solo massimi di classe, mai compilati (la massa reale dipende dall'attrezzatura).
// Angolo della punta, lunghezza delle aste e passo: esclusi (non nella Tab. 1 o non univoci per classe).
const c = (m_kg, toll_m_kg, h_m, toll_h_m, A_m2, max_incudine_kg, max_aste_kg_m) =>
  Object.freeze({ m_kg, toll_m_kg, h_m, toll_h_m, A_m2, max_incudine_kg, max_aste_kg_m });
export const CLASSI_DP = Object.freeze({
  DPL: c(10, 0.1, 0.5, 0.01, 0.0010, 6, 3),
  DPM: c(30, 0.3, 0.5, 0.01, 0.0015, 18, 6),
  DPH: c(50, 0.5, 0.5, 0.01, 0.0015, 18, 6),
  "DPSH-A": c(63.5, 0.5, 0.5, 0.01, 0.0016, 18, 6),
  "DPSH-B": c(63.5, 0.5, 0.75, 0.02, 0.0020, 30, 8),
});
export const RIF_CLASSI = "EN ISO 22476-2:2005+A1:2011, Tab. 1";
const EPS = 1e-9;
const num = (x) => typeof x === "number" && Number.isFinite(x);
const v = (x) => String(x).replace(".", ",");

/** Valori da applicare con il pulsante: solo maglio, caduta e area; l'etichetta del preset si azzera. */
export function valoriNominali(classe) {
  const k = classe && Object.hasOwn(CLASSI_DP, classe) ? CLASSI_DP[classe] : null;
  return k ? { m_maglio_kg: k.m_kg, h_caduta_m: k.h_m, A_punta_m2: k.A_m2, preset: null } : null;
}

/** Avvisi non bloccanti: maglio e caduta fuori dalla tolleranza della classe (limiti compresi). Nessun avviso con preset AGI 1977. */
export function avvisiClasse(s) {
  const k = s?.classe && Object.hasOwn(CLASSI_DP, s.classe) ? CLASSI_DP[s.classe] : null;
  if (!k || s.preset === "AGI 1977") return [];
  const av = [];
  if (num(s.m_maglio_kg) && Math.abs(s.m_maglio_kg - k.m_kg) > k.toll_m_kg + EPS)
    av.push(`Massa del maglio ${v(s.m_maglio_kg)} kg fuori dalla tolleranza della classe ${s.classe} (${v(k.m_kg)} ± ${v(k.toll_m_kg)} kg; ${RIF_CLASSI}).`);
  if (num(s.h_caduta_m) && Math.abs(s.h_caduta_m - k.h_m) > k.toll_h_m + EPS)
    av.push(`Altezza di caduta ${v(s.h_caduta_m)} m fuori dalla tolleranza della classe ${s.classe} (${v(k.h_m.toFixed(2))} ± ${v(k.toll_h_m)} m; ${RIF_CLASSI}).`);
  return av;
}
