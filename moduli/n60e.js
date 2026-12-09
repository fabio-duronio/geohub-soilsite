// GeoHub-SoilSite — N60,E: N_SPT,eq normalizzato al 60 % dell'energia teorica con l'E_R dichiarato. STATO: bozza
// (solo interfaccia e test interni). Specifica approvata il 09/12/2026, claude/soilsite-n60e-specifica.md.
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// Fonte: Skempton A.W. (1986), Géotechnique 36(3), 425–447:
//   p. 430, eq. (8): N60 = N · ER_r / 60 (ER_r in %); p. 426, eq. (1), (6), (7): ER_r = E_r / E* = η_d · ER_v, quindi ER_r ≤ 1.
// Sola correzione energetica: le correzioni per lunghezza delle aste, campionatore e foro (p. 431, Tab. 7) non sono applicate.
// E_R è quello del penetrometro DP: applicarlo a N_SPT,eq (v0.2, energia teorica) è un'ipotesi di progetto, non una regola
// di Skempton. Dato obbligatorio senza default, con origine («misurato» | «dichiarato») e motivazione.
// Senza valore c'è sempre un motivo, mai 0 inventato. N60,E non si salva e non si stampa; non deriva altro.
import { nsptEqLetture } from "./nspteq.js";

export const ER_RIFERIMENTO = 60; // %, Skempton (1986), eq. (8)
export const ER_MAX = 100;        // %, ER_r ≤ 1 (eq. 6–7)
export const ORIGINI_ER = Object.freeze(["misurato", "dichiarato"]);
export const MOTIVI_ER = Object.freeze({
  assente: "E_R non dichiarato",
  non_valido: "E_R non valido",
  origine: "E_R senza origine o motivazione",
});

export const DICHIARAZIONE_N60E =
  "N60,E in bozza: N_SPT,eq normalizzato al 60 % dell'energia teorica con l'E_R dichiarato (Skempton 1986, eq. 8). " +
  "Solo correzione energetica: correzioni per lunghezza delle aste, campionatore e foro (Skempton 1986, Tab. 7) non applicate. " +
  "L'E_R è quello del penetrometro DP: applicarlo a N_SPT,eq è un'ipotesi di progetto, non una regola di Skempton (1986), " +
  "fondata sul fatto che β confronta le energie teoriche delle due prove; l'ipotesi non stabilisce l'equivalenza " +
  "dell'energia trasmessa alla punta. Non è (N1)60 e non è un parametro di progetto.";

/** E_R valido per E_R_percento in (0; 100] (numero) e non valido negli altri casi. */
export const erNonValido = (e) => typeof e !== "number" || !Number.isFinite(e) || e <= 0 || e > ER_MAX;

/** Controllo del dato E_R dello strumento: { ok, E_R, motivo }. */
export function verificaER(s) {
  const no = (motivo) => ({ ok: false, E_R: null, motivo });
  const e = s?.E_R_percento;
  if (e === null || e === undefined) return no(MOTIVI_ER.assente);
  if (erNonValido(e)) return no(MOTIVI_ER.non_valido);
  const m = s.E_R_motivazione;
  if (!ORIGINI_ER.includes(s.E_R_origine) || typeof m !== "string" || m.trim() === "") return no(MOTIVI_ER.origine);
  return { ok: true, E_R: e, motivo: null };
}

/** N60,E per ogni lettura: { er, righe: [{ valore, motivo }] }. Calcolo su N_SPT,eq non arrotondato. */
export function n60eLetture(p) {
  const er = verificaER(p?.strumento);
  const righe = nsptEqLetture(p).righe.map((x) => {
    if (!er.ok) return { valore: null, motivo: er.motivo };
    if (x.valore === null) return { valore: null, motivo: `N_SPT,eq non calcolato: ${x.motivo}` };
    return { valore: x.valore * er.E_R / ER_RIFERIMENTO, motivo: null };
  });
  return { er, righe };
}
