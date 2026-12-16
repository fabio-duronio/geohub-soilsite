// GeoHub-SoilSite — controllo non bloccante del formato della data della prova (v1.0.3, voce M5 dell'audit del 15/12/2026).
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// Convenzione dell'app (non di una norma): formato dichiarato AAAA-MM-GG; accettato anche GG/MM/AAAA (giorno e mese a una o due cifre).
// Il campo resta testo libero: il file salvato e la stampa riportano il testo come inserito, senza conversioni.
// Campo vuoto = nessun avviso. Un avviso non blocca né modifica alcun valore di calcolo.

export const FORMATO_DATA = "AAAA-MM-GG (accettato anche GG/MM/AAAA)";

/** Restituisce null se la data è vuota o in un formato accettato e esistente nel calendario; altrimenti il testo dell'avviso. */
export function avvisoData(testo) {
  const t = typeof testo === "string" ? testo.trim() : "";
  if (!t) return null;
  let a, m, g, r;
  if ((r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t))) [, a, m, g] = r;
  else if ((r = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t))) [, g, m, a] = r;
  else return `Data in formato non riconosciuto: usare ${FORMATO_DATA}.`;
  const d = new Date(Date.UTC(2000, Number(m) - 1, Number(g)));
  d.setUTCFullYear(Number(a)); // anni 0–99 senza la rimappatura 1900+ di Date.UTC
  if (d.getUTCFullYear() !== Number(a) || d.getUTCMonth() !== Number(m) - 1 || d.getUTCDate() !== Number(g)) {
    return `Data non esistente nel calendario: usare ${FORMATO_DATA}.`;
  }
  return null;
}
