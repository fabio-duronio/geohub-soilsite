// GeoHub-SoilSite — densità relativa Dr = √[(N1)60,E / 60]. STATO: calcolabile con avvertenza (v1.0.4).
// Specifica approvata il 10/12/2026, claude/soilsite-dr-specifica.md.
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// Fonte: Skempton A.W. (1986), Géotechnique 36(3), p. 444: per Dr > 0,35, (N1)60/Dr² = 60; p. 446: (N1)60/Dr² ≈ 60 è la
// migliore correlazione media per depositi naturali di sabbia normalmente consolidati; parametri quasi costanti per
// 0,35 < Dr < 0,85 e 0,5 < σ′v < 2,5 kg/cm² → 49–245 kPa (1 kg/cm² = 98,07 kPa, arrotondato; decisione del 10/12/2026).
// Classificazione: correlazione prescritta per la SPT, estesa alla DP per analogia; (N1)60,E come ingresso è convenzione
// di modello (Skempton usa il suo (N1)60, con C_N delle eq. 20–21 e le correzioni della Tab. 7, p. 431).
// A = 60 fisso; fuori campo il valore resta calcolato con avviso. Non si salva, non si stampa, non alimenta altre voci.
import { n160eLetture } from "./n160e.js";
import { tensioniLetture } from "./tensioni.js";
import { assegnaLetture } from "../modello/strati.js";
import { riconosciNatura } from "../modello/retini.js";
import { notaDichiarato, haTorba } from "../modello/comportamento.js";

export const A_DR = 60;
export const DR_MIN = 0.35, DR_MAX = 0.85;
export const SV_MIN_KPA = 49, SV_MAX_KPA = 245;
export const AVVISO_DR = "Dr fuori da 0,35–0,85: estensione della correlazione (Skempton 1986, p. 446)";
export const AVVISO_SV = "σ′v0 fuori da 49–245 kPa: estensione della correlazione (Skempton 1986, p. 446)";
export const AVVISO_DR_100 = "Dr > 100 %: oltre il limite fisico, estrapolazione oltre il campo di validità (Skempton 1986, p. 446)";
export const AVVISO_N0 = "N = 0: avanzamento senza colpi"; // stesso testo del motivo N0 di rpd.js
// v1.0.2 (audit 4, D1): con N = 0 le correlazioni non sono applicabili; «—» con questo motivo, mai 0 nelle statistiche.
export const MOTIVO_N0_CORR = "N = 0: correlazione non applicabile";
export const AVVISO_COESIVO = "strato con componente coesiva o organica (argilla, limo o torba): C_N, (N1)60,E e Dr " +
  "(Skempton 1986; Youd, Idriss et al. 2001, da Liao & Whitman 1986) valgono solo per sabbie";
// Componenti coesive/organiche di riconosciNatura (modello/retini.js): limo, argilla, torba. Lo strato è quello di
// assegnaLetture (assegnata o scelta); lettura a cavallo senza scelta: nessun avviso. Il valore non cambia.
const COESIVE = ["L", "A", "T"];

/** Dr (rapporto) da (N1)60,E e σ′v0 in kPa: { valore, avviso }; avviso = testi uniti da « · », null se nel campo.
 *  Dr > 1: avviso del limite fisico al posto di quello generico 0,35–0,85. */
export function calcolaDr(n1, s) {
  const d = Math.sqrt(n1 / A_DR);
  const fuoriDr = d < DR_MIN || d > DR_MAX;
  const fuoriSv = s < SV_MIN_KPA || s > SV_MAX_KPA;
  const avvisi = [d > 1 ? AVVISO_DR_100 : fuoriDr ? AVVISO_DR : null, fuoriSv ? AVVISO_SV : null].filter(Boolean);
  return { valore: d, avviso: avvisi.length ? avvisi.join(" · ") : null };
}

/** Dr per ogni lettura: { righe: [{ valore, avviso, motivo }] }. Senza (N1)60,E: «—» con il motivo, mai 0 inventato. */
export function drLetture(p) {
  const ten = tensioniLetture(p).righe, ass = assegnaLetture(p).righe;
  const righe = n160eLetture(p).righe.map((x, i) => {
    if (x.valore === null) return { valore: null, avviso: null, motivo: `(N1)60,E non calcolato: ${x.motivo}` };
    if (p.letture[i]?.N === 0) return { valore: null, avviso: null, motivo: MOTIVO_N0_CORR };
    const d = calcolaDr(x.valore, ten[i].sigma_v0_eff);
    const strato = (p.strati ?? []).find((s) => s.id === ass[i]?.strato);
    const coesivo = !!strato && riconosciNatura(strato.natura).componenti.some((c) => COESIVE.includes(c));
    const dich = strato ? notaDichiarato(strato, "sabbioso") : null; // v1.1 (A5)
    d.avviso = [d.avviso, dich, (dich ? haTorba(strato) : coesivo) ? AVVISO_COESIVO : null]
      .filter(Boolean).join(" · ") || null;
    return { ...d, motivo: null };
  });
  return { righe };
}
