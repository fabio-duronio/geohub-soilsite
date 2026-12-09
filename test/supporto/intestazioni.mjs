// Controllo unico delle intestazioni N60 / (N1)60 nei test del browser (specifica approvata il 09/12/2026,
// claude/soilsite-n1-60e-specifica.md, §6). Ammesse solo le grandezze con sola correzione energetica, in bozza;
// vietata ogni altra intestazione che contenga N60, (N1)60, N1_60 o N1,60 (es. «N60», «(N1)60», «N60 completo»).
export const AMMESSE_N60 = Object.freeze(["N60,E", "N60,E (bozza)", "(N1)60,E", "(N1)60,E (bozza)"]);
const N60 = /N60|\(N1\)60|N1_60|N1,60/;

/** Intestazioni che citano N60 o (N1)60 senza essere tra quelle ammesse (confronto esatto, spazi esterni ignorati). */
export const intestazioniN60NonAmmesse = (intestazioni) =>
  intestazioni.map((h) => String(h).trim()).filter((h) => N60.test(h) && !AMMESSE_N60.includes(h));
