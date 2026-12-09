// GeoHub-SoilSite — (N1)60,E = C_N · N60,E. STATO: bozza (solo interfaccia e test interni).
// Specifica approvata il 09/12/2026, claude/soilsite-n1-60e-specifica.md.
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// Fonti: Skempton A.W. (1986), Géotechnique 36(3), p. 443, eq. (18): N1 = C_N · N; p. 425: (N1)60 è N60 normalizzato
// alla pressione efficace di 1 kg/cm² ≈ 100 kPa. N60,E: Skempton (1986), p. 430, eq. (8), sola correzione energetica
// (moduli/n60e.js). C_N: Youd & Idriss (2001), p. 300, eq. 9 (moduli/cn.js); le espressioni di C_N di Skempton (p. 443,
// eq. 19–21) non sono usate.
// Grandezza distinta da (N1)60: le correzioni C_B, C_S, C_R (Skempton 1986, Tab. 7, p. 431) non sono applicate.
// Calcolo sui valori non arrotondati; senza valore c'è sempre un motivo (prima N60,E, poi C_N), mai 0 inventato.
// L'avviso di C_N (200 < σ′v0 ≤ 300 kPa) accompagna il valore. Non si salva, non si stampa, non alimenta correlazioni.
import { n60eLetture } from "./n60e.js";
import { cnLetture } from "./cn.js";

export const DICHIARAZIONE_N160E =
  "(N1)60,E in bozza: (N1)60,E = C_N · N60,E (Skempton 1986, eq. 18, con C_N di Youd & Idriss 2001, eq. 9). " +
  "Non è (N1)60: contiene solo la correzione energetica e la normalizzazione a 100 kPa; le correzioni C_B, C_S, C_R " +
  "(Skempton 1986, Tab. 7) non sono applicate. Non alimenta correlazioni e non è un parametro di progetto.";

/** (N1)60,E per ogni lettura: { righe: [{ valore, avviso, motivo }] }. */
export function n160eLetture(p) {
  const n60 = n60eLetture(p).righe, cn = cnLetture(p).righe;
  const righe = n60.map((a, i) => {
    const c = cn[i];
    if (a.valore === null) return { valore: null, avviso: null, motivo: `N60,E non calcolato: ${a.motivo}` };
    if (c.valore === null) return { valore: null, avviso: null, motivo: `C_N non calcolato: ${c.motivo}` };
    return { valore: c.valore * a.valore, avviso: c.avviso, motivo: null };
  });
  return { righe };
}
