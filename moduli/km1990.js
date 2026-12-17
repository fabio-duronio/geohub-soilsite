// GeoHub-SoilSite — φ′, c_u ed E′ da N60,E (Kulhawy & Mayne 1990). STATO: calcolabile con avvertenza (v1.0.4).
// Specifica approvata il 10/12/2026, claude/soilsite-v042-km1990-specifica.md.
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// Fonte: Kulhawy F.H., Mayne P.W. (1990), Manual on Estimating Soil Properties for Foundation Design, EPRI EL-6800:
//   p. 1-7: pa = 101,3 kN/m²;
//   p. 4-14, eq. 4-11: φ′tc ≈ tan⁻¹[N / (12,2 + 20,3·σ′v0/pa)]^0,34 (approssima la Fig. 4-13, Schmertmann); da non usare
//     a profondità molto basse, sotto 1–2 m; sezione dei terreni granulari (p. 4-13);
//   p. 4-53, eq. 4-59: su/pa ≈ 0,06·N (dalla Tab. 4-10); correlazioni su–N deboli;
//   pp. 5-17 e 5-18, eq. 5-26a–c: E/pa ≈ 5·N60 (sabbie con fini), 10·N60 (sabbie pulite NC), 15·N60 (sabbie pulite OC),
//     «first order estimator».
// Classificazione: correlazioni SPT estese alla DP per analogia; N60,E come ingresso è convenzione di modello per φ′ e c_u
// (la fonte usa N) ed è prescritto dalla fonte per E′ (N60). Il modulo edometrico M (eq. 6-13, Fig. 6-9) è più sotto (v1.0).
// Avvisi non bloccanti: il valore resta calcolato. Nulla si salva né si stampa; solo il caso di E′ (strato.caso_E) è un dato.
import { n60eLetture } from "./n60e.js";
import { tensioniLetture } from "./tensioni.js";
import { assegnaLetture } from "../modello/strati.js";
import { riconosciNatura } from "../modello/retini.js";
import { comportamento, motivoComportamento, notaDichiarato, haTorba } from "../modello/comportamento.js";
import { MOTIVO_N0_CORR } from "./dr.js";

export const PA_KM = 101.3; // kPa, p. 1-7
export const Z_MIN_PHI_M = 2; // m, p. 4-14 («less than 1 to 2 m»)
export const CASI_E = Object.freeze(["con_fini", "pulite_NC", "pulite_OC"]);
export const K_E = Object.freeze({ con_fini: 5, pulite_NC: 10, pulite_OC: 15 });
export const ETICHETTE_CASO_E = Object.freeze({
  con_fini: "sabbie con fini (k = 5)", pulite_NC: "sabbie pulite NC (k = 10)", pulite_OC: "sabbie pulite OC (k = 15)" });

export const AVVISO_PHI_Z = "φ′: z < 2 m, correlazione da non usare a profondità molto basse (Kulhawy & Mayne 1990, p. 4-14)";
export const AVVISO_PHI_COESIVO = "φ′: strato con componente coesiva o organica (argilla, limo o torba); " +
  "l'eq. 4-11 è per terreni granulari (Kulhawy & Mayne 1990, p. 4-13)";
export const AVVISO_CU_GRANULARE = "c_u: strato senza limo, argilla o torba; l'eq. 4-59 è per terreni coesivi (Kulhawy & Mayne 1990, p. 4-53)";
export const AVVISO_E_SABBIA = "E′: strato senza sabbia; l'eq. 5-26 è per sabbie (Kulhawy & Mayne 1990, p. 5-17)";
export const MOTIVO_NON_ASSEGNATA = "lettura non assegnata a uno strato";
const COESIVE = ["L", "A", "T"];

/** φ′ in gradi da N60,E e σ′v0 (kPa), eq. 4-11. */
export const calcolaPhi = (n60, s) => Math.atan((n60 / (12.2 + 20.3 * s / PA_KM)) ** 0.34) * 180 / Math.PI;
/** c_u in kPa da N60,E, eq. 4-59. */
export const calcolaCu = (n60) => 0.06 * PA_KM * n60;
/** E′ in MPa da N60,E e dal caso dello strato, eq. 5-26a–c. */
export const calcolaE = (n60, caso) => K_E[caso] * PA_KM * n60 / 1000;

const unisci = (a) => a.filter(Boolean).join(" · ") || null;
export const MOTIVO_M_DICHIARATO_SABBIOSO = "comportamento dichiarato sabbioso: l'eq. 6-13 è per terreni coesivi; per le sabbie si usa E′";
// v1.1 (A5): avvisi di litologia. Senza scelta, l'avviso dalla natura; con la scelta, la nota dichiarata (la torba resta).
function litologia(b, per, dallaNatura, testo) {
  const dich = b.strato ? notaDichiarato(b.strato, per) : null;
  if (!dich) return [dallaNatura ? testo : null];
  return [dich, per === "sabbioso" && haTorba(b.strato) ? testo : null];
}
const senza = (motivo) => ({ valore: null, avviso: null, motivo });

/** Dati comuni per lettura: N60,E, σ′v0, strato assegnato o scelto, componenti riconosciute della natura. */
function base(p) {
  const n60 = n60eLetture(p).righe, ten = tensioniLetture(p).righe, ass = assegnaLetture(p).righe;
  return n60.map((x, i) => {
    const strato = (p.strati ?? []).find((s) => s.id === ass[i]?.strato) ?? null;
    return { n60: x, ten: ten[i], strato, comp: strato ? riconosciNatura(strato.natura).componenti : [],
      n0: p.letture[i]?.N === 0, z: p.letture[i]?.z_m };
  });
}
const motivoN60 = (x) => `N60,E non calcolato: ${x.motivo}`;
// v1.0.2 (audit 4, D1): N = 0 → «—» con motivo per φ′, c_u, E′ e M (stessa regola di Dr e R_pd).

/** φ′ per lettura: { righe: [{ valore (°), avviso, motivo }] }. */
export function phiLetture(p) {
  return { righe: base(p).map((b) => {
    if (b.n60.valore === null) return senza(motivoN60(b.n60));
    if (b.n0) return senza(MOTIVO_N0_CORR);
    const s = b.ten.sigma_v0_eff;
    if (s === null) return senza(`σ′v0 non calcolata: ${b.ten.motivo ?? "falda non dichiarata"}`);
    return { valore: calcolaPhi(b.n60.valore, s), motivo: null, avviso: unisci([b.z < Z_MIN_PHI_M ? AVVISO_PHI_Z : null,
      ...litologia(b, "sabbioso", b.comp.some((c) => COESIVE.includes(c)), AVVISO_PHI_COESIVO)]) };
  }) };
}

/** c_u per lettura: { righe: [{ valore (kPa), avviso, motivo }] }. */
export function cuLetture(p) {
  return { righe: base(p).map((b) => {
    if (b.n60.valore === null) return senza(motivoN60(b.n60));
    if (b.n0) return senza(MOTIVO_N0_CORR);
    const granulare = b.comp.length > 0 && !b.comp.some((c) => COESIVE.includes(c));
    return { valore: calcolaCu(b.n60.valore), motivo: null, avviso: unisci(litologia(b, "coesivo", granulare, AVVISO_CU_GRANULARE)) };
  }) };
}

/** E′ per lettura: { righe: [{ valore (MPa), avviso, motivo }] }; il caso è quello dello strato assegnato o scelto. */
export function eLetture(p) {
  return { righe: base(p).map((b) => {
    if (b.n60.valore === null) return senza(motivoN60(b.n60));
    if (b.n0) return senza(MOTIVO_N0_CORR);
    if (!b.strato) return senza(MOTIVO_NON_ASSEGNATA);
    if (!CASI_E.includes(b.strato.caso_E)) return senza(`caso di E′ non scelto per lo strato ${b.strato.id}`);
    const sabbia = b.comp.length > 0 && !b.comp.includes("S");
    const dich = notaDichiarato(b.strato, "sabbioso");
    return { valore: calcolaE(b.n60.valore, b.strato.caso_E), motivo: null, avviso: unisci([dich, sabbia ? AVVISO_E_SABBIA : null]) };
  }) };
}

// Modulo edometrico M per la DP (v1.0, scheda approvata il 15/12/2026, B1–B2): M = f·pa·N60,E (eq. 6-13, p. 6-8);
// N60,E al posto di N è una convenzione di modello (come per φ′ e c_u). f dalla Fig. 6-9 (p. 6-9, Stroud, 9 argille britanniche):
// il testo (pp. 6-8 e 6-9) non dà né formula né tabella di f. Valori letti dalla Fig. 6-9, precisione ±0,05 (±0,1 vicino a PI 15),
// digitalizzazione rifatta a 600 dpi dopo l'audit del 15/12/2026 (centro del tratto); i punti a PI 30, 40, 45 e 55 sono interpolati
// tra i tratti visibili perché i dati coprono la curva. Interpolazione lineare SOLO tra PI 15 e 65, nessuna estrapolazione,
// nessuna curva analitica adattata ai punti. Non sono i coefficienti f1 di Stroud per c_u (altra grandezza).
// Il valore di f mostrato accanto a PI è lo stesso usato nel calcolo (fDaPI). PI è un dato facoltativo dello strato.
export const CURVA_F_PI = Object.freeze([[15, 6.75], [17.5, 5.96], [20, 5.5], [22.5, 5.2], [25, 4.97], [27.5, 4.81], [30, 4.68], [35, 4.53], [40, 4.46], [45, 4.39], [55, 4.31], [65, 4.22]]);
export const PUNTI_F_INTERPOLATI = Object.freeze([30, 40, 45, 55]); // coperti dai dati nella figura
export const PRECISIONE_F = "valori letti dalla Fig. 6-9, precisione ±0,05 (±0,1 vicino a PI 15)";
export const PI_CAMPO = Object.freeze({ min: 15, max: 65 });
/** f dalla Fig. 6-9 per PI in %; null fuori da 15–65. */
export function fDaPI(pi) {
  if (!(typeof pi === "number" && Number.isFinite(pi)) || pi < PI_CAMPO.min || pi > PI_CAMPO.max) return null;
  for (let i = 1; i < CURVA_F_PI.length; i++) {
    const [x0, y0] = CURVA_F_PI[i - 1], [x1, y1] = CURVA_F_PI[i];
    if (pi <= x1) return y0 + (y1 - y0) * (pi - x0) / (x1 - x0);
  }
  return CURVA_F_PI.at(-1)[1];
}
/** M in MPa da f e N60,E, eq. 6-13. */
export const calcolaMdp = (f, n60) => f * PA_KM * n60 / 1000;
export const AVVISO_M_PI_MANCANTE = (id) => `M: PI non dichiarato per lo strato coesivo ${id}; M non calcolato (Kulhawy & Mayne 1990, eq. 6-13 e Fig. 6-9)`;
export const motivoPiFuori = (pi) => `PI = ${String(pi).replace(".", ",")} % fuori da 15–65: f non definito dalla curva della Fig. 6-9 (nessuna estrapolazione)`;
export const MOTIVO_M_SABBIE = "strato senza limo, argilla o torba: l'eq. 6-13 è per terreni coesivi; per le sabbie si usa E′";

/** M per lettura: { righe: [{ valore (MPa), f, avviso, motivo }] }. */
export function mLetture(p) {
  return { righe: base(p).map((b) => {
    if (b.n60.valore === null) return { ...senza(motivoN60(b.n60)), f: null };
    if (b.n0) return { ...senza(MOTIVO_N0_CORR), f: null };
    if (!b.strato) return { ...senza(MOTIVO_NON_ASSEGNATA), f: null };
    const mC = motivoComportamento(b.strato); // v1.1 (A5)
    if (mC) return { ...senza(mC), f: null };
    const c = comportamento(b.strato), nota = notaDichiarato(b.strato, "coesivo");
    if (c !== "coesivo") return { ...senza(c === null ? "natura dello strato non riconosciuta" : nota ? MOTIVO_M_DICHIARATO_SABBIOSO : MOTIVO_M_SABBIE), f: null };
    const pi = b.strato.PI;
    if (pi === null || pi === undefined) return { valore: null, f: null, motivo: `PI non dichiarato per lo strato ${b.strato.id}`, avviso: AVVISO_M_PI_MANCANTE(b.strato.id) };
    const f = fDaPI(pi);
    if (f === null) return { ...senza(motivoPiFuori(pi)), f: null };
    return { valore: calcolaMdp(f, b.n60.valore), f, motivo: null, avviso: nota };
  }) };
}
