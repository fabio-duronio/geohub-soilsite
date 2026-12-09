// GeoHub-SoilSite — fattore C_N per la tensione verticale efficace (specifica approvata il 09/12/2026,
// claude/soilsite-n1-specifica.md). Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// Fonte operativa: Youd T.L., Idriss I.M. (2001), J. Geotech. Geoenviron. Eng. 127(4), 297–313, p. 300, eq. 9:
//   C_N = (p_a / σ′v0)^0,5, p_a ≈ 100 kPa; C_N non deve superare 1,7 (il 2,0 degli atti NCEER ridotto per consenso);
//   per σ′v0 > 200 kPa i risultati sono incerti; per σ′v0 > 300 kPa l'eq. 9 non va applicata.
//   σ′v0 è quella del momento della prova (falda misurata), non con una falda più alta ipotizzata per cautela.
// Fonte primaria indicata dalla fonte operativa: Liao & Whitman (1986a), J. Geotech. Eng. 112(3), 373–377 (non consultata).
// Stato bozza: C_N si applica solo a N60,E per (N1)60,E (moduli/n160e.js, decisione del 09/12/2026); non si salva e non si stampa.
import { tensioniLetture } from "./tensioni.js";

export const PA_KPA = 100;
export const CN_MAX = 1.7;
export const SOGLIA_AVVISO_KPA = 200;
export const SOGLIA_BLOCCO_KPA = 300;
export const DICHIARAZIONE_CN = "C_N in bozza: applicato solo a N60,E per (N1)60,E; non è un parametro di progetto. " +
  "C_N = min((p_a/σ′v0)^0,5; 1,7), p_a = 100 kPa (Youd & Idriss (2001), p. 300, eq. 9, da Liao & Whitman (1986a)); " +
  "risultati incerti oltre 200 kPa, nessun valore oltre 300 kPa. σ′v0 calcolata con la falda al momento della prova.";

const AVVISO = "σ′v0 > 200 kPa: risultati dell'eq. 9 incerti (Youd & Idriss 2001, p. 300)";
const BLOCCO = "σ′v0 > 300 kPa: oltre 300 kPa l'eq. 9 non va applicata (Youd & Idriss 2001, p. 300)";

/** C_N da σ′v0 in kPa: { valore, avviso, motivo }. Mai 0: senza valore c'è sempre un motivo. */
export function calcolaCN(s) {
  const no = (motivo) => ({ valore: null, avviso: null, motivo });
  if (typeof s !== "number" || !Number.isFinite(s)) return no("σ′v0 non valida");
  if (s <= 0) return no("σ′v0 nulla o negativa");
  if (s > SOGLIA_BLOCCO_KPA) return no(BLOCCO);
  return { valore: Math.min(Math.sqrt(PA_KPA / s), CN_MAX), avviso: s > SOGLIA_AVVISO_KPA ? AVVISO : null, motivo: null };
}

/** C_N per ogni lettura (tutte le righe, di qualunque stato), dalla σ′v0 del modulo tensioni. */
export function cnLetture(p) {
  const righe = tensioniLetture(p).righe.map((t) => {
    if (t.sigma_v0_eff === null)
      return { valore: null, avviso: null, motivo: `σ′v0 non calcolata: ${t.motivo ?? "falda non dichiarata"}` };
    return calcolaCN(t.sigma_v0_eff);
  });
  return { righe, dichiarazioni: [DICHIARAZIONE_CN] };
}
