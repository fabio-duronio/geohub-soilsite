// GeoHub-SoilSite — φ′, c_u ed E′ da N60,E (Kulhawy & Mayne 1990). STATO: bozza (solo interfaccia e test interni).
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
// (la fonte usa N) ed è prescritto dalla fonte per E′ (N60). Il modulo edometrico M (eq. 6-13, Fig. 6-9) è rinviato.
// Avvisi non bloccanti: il valore resta calcolato. Nulla si salva né si stampa; solo il caso di E′ (strato.caso_E) è un dato.
import { n60eLetture } from "./n60e.js";
import { tensioniLetture } from "./tensioni.js";
import { assegnaLetture } from "../modello/strati.js";
import { riconosciNatura } from "../modello/retini.js";
import { AVVISO_N0 } from "./dr.js";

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
const senza = (motivo) => ({ valore: null, avviso: null, motivo });

/** Dati comuni per lettura: N60,E, σ′v0, strato assegnato o scelto, componenti riconosciute della natura. */
function base(p) {
  const n60 = n60eLetture(p).righe, ten = tensioniLetture(p).righe, ass = assegnaLetture(p).righe;
  return n60.map((x, i) => {
    const strato = (p.strati ?? []).find((s) => s.id === ass[i]?.strato) ?? null;
    return { n60: x, ten: ten[i], strato, comp: strato ? riconosciNatura(strato.natura).componenti : [],
      n0: p.letture[i]?.N === 0 ? AVVISO_N0 : null, z: p.letture[i]?.z_m };
  });
}
const motivoN60 = (x) => `N60,E non calcolato: ${x.motivo}`;

/** φ′ per lettura: { righe: [{ valore (°), avviso, motivo }] }. */
export function phiLetture(p) {
  return { righe: base(p).map((b) => {
    if (b.n60.valore === null) return senza(motivoN60(b.n60));
    const s = b.ten.sigma_v0_eff;
    if (s === null) return senza(`σ′v0 non calcolata: ${b.ten.motivo ?? "falda non dichiarata"}`);
    return { valore: calcolaPhi(b.n60.valore, s), motivo: null, avviso: unisci([b.n0, b.z < Z_MIN_PHI_M ? AVVISO_PHI_Z : null,
      b.comp.some((c) => COESIVE.includes(c)) ? AVVISO_PHI_COESIVO : null]) };
  }) };
}

/** c_u per lettura: { righe: [{ valore (kPa), avviso, motivo }] }. */
export function cuLetture(p) {
  return { righe: base(p).map((b) => {
    if (b.n60.valore === null) return senza(motivoN60(b.n60));
    const granulare = b.comp.length > 0 && !b.comp.some((c) => COESIVE.includes(c));
    return { valore: calcolaCu(b.n60.valore), motivo: null, avviso: unisci([b.n0, granulare ? AVVISO_CU_GRANULARE : null]) };
  }) };
}

/** E′ per lettura: { righe: [{ valore (MPa), avviso, motivo }] }; il caso è quello dello strato assegnato o scelto. */
export function eLetture(p) {
  return { righe: base(p).map((b) => {
    if (b.n60.valore === null) return senza(motivoN60(b.n60));
    if (!b.strato) return senza(MOTIVO_NON_ASSEGNATA);
    if (!CASI_E.includes(b.strato.caso_E)) return senza(`caso di E′ non scelto per lo strato ${b.strato.id}`);
    const sabbia = b.comp.length > 0 && !b.comp.includes("S");
    return { valore: calcolaE(b.n60.valore, b.strato.caso_E), motivo: null, avviso: unisci([b.n0, sabbia ? AVVISO_E_SABBIA : null]) };
  }) };
}
