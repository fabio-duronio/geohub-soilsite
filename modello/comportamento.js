// Comportamento dello strato per la via di M (v1.1, scheda approvata il 17/12/2026, voce A5). Convenzione di modello dell'app.
// Automatico (campo assente): limo, argilla o torba nella natura → coesivo; altre componenti riconosciute → sabbioso.
// Scelta esplicita «sabbioso» | «coesivo»: vale solo con la motivazione; cambia la via di M e gli avvisi di litologia.
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
import { riconosciNatura } from "./retini.js";

export const COMPORTAMENTI = Object.freeze(["sabbioso", "coesivo"]);
const COESIVE = ["L", "A", "T"];
const componenti = (s) => riconosciNatura(s?.natura).componenti;

export function comportamentoAutomatico(s) {
  const c = componenti(s);
  return c.some((x) => COESIVE.includes(x)) ? "coesivo" : c.length ? "sabbioso" : null;
}
const motivata = (s) => typeof s?.comportamento_motivazione === "string" && s.comportamento_motivazione.trim() !== "";
/** Scelta valida e motivata, altrimenti null. */
export const comportamentoDichiarato = (s) => (COMPORTAMENTI.includes(s?.comportamento) && motivata(s) ? s.comportamento : null);
/** Motivo del «—» di M quando la scelta manca della motivazione; null altrimenti. */
export const motivoComportamento = (s) => (COMPORTAMENTI.includes(s?.comportamento) && !motivata(s)
  ? `M: comportamento ${s.comportamento} scelto senza motivazione (strato ${s.id})` : null);
/** Comportamento in uso: «sabbioso», «coesivo» o null (natura non riconosciuta, nessuna scelta). */
export const comportamento = (s) => comportamentoDichiarato(s) ?? comportamentoAutomatico(s);
export const haTorba = (s) => componenti(s).includes("T");

/** Nota che sostituisce l'avviso di litologia quando il comportamento è dichiarato. `per`: comportamento richiesto dalla correlazione. */
export function notaDichiarato(s, per) {
  const d = comportamentoDichiarato(s);
  if (!d) return null;
  const natura = String(s.natura ?? "").replace(/·/g, "-").trim() || "non indicata";
  const base = `comportamento dichiarato: ${d} (natura: ${natura})`;
  return d === per ? base : `${base}; correlazione per terreni ${per === "coesivo" ? "coesivi" : "sabbiosi"}`;
}
