// GeoHub-SoilSite — c_u da CPT a punta meccanica (CPTM). STATO: bozza (solo interfaccia e test interni).
// Specifica claude/soilsite-v052-cu-cptm-specifica.md (approvata il 14/12/2026).
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// Fonte: Kulhawy F.H., Mayne P.W. (1990), Manual on Estimating Soil Properties for Foundation Design, EPRI EL-6800:
//   p. 4-55, eq. 4-61: qc = Nk·su + σvo (verificata a vista sulla pagina il 14/12/2026), risolta rispetto a su:
//     su = (qc − σvo) / Nk, con qc resistenza di punta, σvo tensione verticale totale, Nk fattore di cono;
//   p. 4-55: Nk ≈ 9 (taglio generale); p. 4-56: 7–13 (espansione di cavità), 14–18 (penetrazione stazionaria);
//   p. 4-56: i valori empirici di Nk mescolano coni elettrici e meccanici e resistenze di riferimento non omogenee;
//   App. B, p. B-4: nelle argille e nei limi la qc del cono meccanico supera quella del cono elettrico.
// Classificazione (regola del 10/12/2026): relazione prescritta dalla fonte per la CPT senza distinzione di cono;
// applicata alla punta meccanica con N_k dichiarato dall'utente per strato (nessun default).
// σv0 da moduli/tensioni.js (AGI 1977, pp. 93 e 95). f_s non è usata. Nulla si salva né si stampa; sono dati solo
// N_k, N_k_max, N_k_origine e N_k_motivazione dello strato.
import { righeCptm, ORIGINI_NK } from "../modello/cptm.js";
import { tensioniLetture } from "./tensioni.js";
import { riconosciNatura } from "../modello/retini.js";

export const NK_RIFERIMENTO = Object.freeze({ min: 7, max: 18 }); // estremi dei campi teorici riportati (pp. 4-55, 4-56)
export { ORIGINI_NK };
export const ETICHETTE_ORIGINE_NK = Object.freeze({ tarato_in_sito: "tarato in sito", da_letteratura: "da letteratura" });
const COESIVE = ["L", "A", "T"];

export const AVVISO_CU_CPTM_GRANULARE = "c_u: strato senza limo, argilla o torba; l'eq. 4-61 vale per terreni coesivi in condizioni non drenate (Kulhawy & Mayne 1990, p. 4-55)";
export const avvisoNk = (v) => `c_u: N_k = ${String(v).replace(".", ",")} fuori da 7–18 (campi teorici riportati da Kulhawy & Mayne 1990, pp. 4-55 e 4-56)`;
export const MOTIVO_QC_SV0 = "q_c non supera σv0";

export const DICHIARAZIONE_CU_CPTM =
  "c_u (bozza) = (q_c − σv0)/N_k, Kulhawy & Mayne (1990), EPRI EL-6800, eq. 4-61, p. 4-55, per terreni coesivi in condizioni non drenate. " +
  "N_k è dichiarato dall'utente per strato: il risultato dipende interamente da questa scelta. " +
  "I valori empirici di N_k in letteratura mescolano coni elettrici e meccanici e sono ricavati con resistenze di riferimento non omogenee (p. 4-56). " +
  "Nelle argille la q_c del cono meccanico tende a superare quella del cono elettrico (App. B, p. B-4): con un N_k tarato su cono elettrico c_u può risultare sovrastimata. " +
  "q_c non è corretta per le pressioni interstiziali (q_T non disponibile con il cono meccanico).";
export const NOTA_PERCORSI_CU =
  "c_u è lineare in q_c e σv0: la media di c_u per strato coincide con c_u calcolata dalle medie di q_c e σv0 " +
  "(i due percorsi «correla → aggrega» e «aggrega → correla» danno lo stesso valore medio); la differenza si mostra solo per la mediana.";

const num = (x) => typeof x === "number" && Number.isFinite(x);
const unisci = (a) => a.filter(Boolean).join(" · ") || null;

/** c_u in kPa: q_c e σv0 in kPa, N_k adimensionale. */
export const calcolaCuCptm = (qc, sv0, nk) => (qc - sv0) / nk;

/** Lo strato ha N_k utilizzabile? null se sì, altrimenti il motivo. */
export function motivoNk(s) {
  if (!s) return "lettura non assegnata a uno strato";
  if (!num(s.N_k) || s.N_k <= 0) return `N_k non dichiarato per lo strato ${s.id}`;
  if (!ORIGINI_NK.includes(s.N_k_origine) || typeof s.N_k_motivazione !== "string" || !s.N_k_motivazione.trim())
    return `origine e motivazione di N_k da inserire (strato ${s.id})`;
  return null;
}
const coesivo = (s) => riconosciNatura(s?.natura).componenti.some((c) => COESIVE.includes(c));
const granulare = (s) => { const c = riconosciNatura(s?.natura).componenti; return c.length > 0 && !c.some((x) => COESIVE.includes(x)); };

const MOTIVI_ASS = { a_cavallo: "lettura a cavallo di un limite, senza scelta", esclusa: "lettura esclusa", non_assegnata: "lettura non assegnata a uno strato" };

/** Per lettura: tensioni, c_u con N_k, c_u con N_k,max (se dichiarato), motivo o avviso. */
export function cuCptmLetture(p) {
  const R = righeCptm(p), T = tensioniLetture(p);
  const righe = R.map((r, i) => {
    const t = T.righe[i];
    const out = { sigma_v0: t.sigma_v0, u0: t.u0, sigma_v0_eff: t.sigma_v0_eff, motivo_tensioni: t.motivo, cu: null, cu_nkmax: null, motivo: null, avviso: null, strato: null };
    const no = (m) => ({ ...out, motivo: m });
    if (r.stato !== "valida") return no(`lettura ${r.stato}: nessun valore`);
    if (r.qc_kPa === null) return no("q_c da inserire");
    if (!(r.assegnazione_stato === "assegnata" || r.assegnazione_stato === "scelta")) return no(MOTIVI_ASS[r.assegnazione_stato] ?? "lettura non assegnata a uno strato");
    const s = (p.strati ?? []).find((x) => x.id === r.strato) ?? null;
    const mNk = motivoNk(s); if (mNk) return { ...no(mNk), strato: s?.id ?? null, nk_da_segnalare: !!s && (coesivo(s) || s.N_k != null) };
    if (t.sigma_v0 === null) return no(`σv0 non calcolata: ${t.motivo ?? "dati mancanti"}`);
    if (r.qc_kPa - t.sigma_v0 <= 0) return no(MOTIVO_QC_SV0);
    const cu = calcolaCuCptm(r.qc_kPa, t.sigma_v0, s.N_k);
    const cuMax = num(s.N_k_max) && s.N_k_max > s.N_k ? calcolaCuCptm(r.qc_kPa, t.sigma_v0, s.N_k_max) : null;
    const fuori = [s.N_k, ...(num(s.N_k_max) ? [s.N_k_max] : [])].find((v) => v < NK_RIFERIMENTO.min || v > NK_RIFERIMENTO.max);
    return { ...out, strato: s.id, cu, cu_nkmax: cuMax, avviso: unisci([granulare(s) ? AVVISO_CU_CPTM_GRANULARE : null, fuori !== undefined ? avvisoNk(fuori) : null]) };
  });
  return { righe, avvisiTensioni: T.avvisi, dichiarazioniTensioni: T.dichiarazioni };
}

function descrittive(v) {
  const n = v.length;
  if (!n) return { n: 0, media: null, mediana: null, s: null, min: null, max: null };
  const o = [...v].sort((a, b) => a - b), media = o.reduce((t, x) => t + x, 0) / n;
  const mediana = n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2;
  const s = n < 2 ? null : Math.sqrt(o.reduce((t, x) => t + (x - media) ** 2, 0) / (n - 1));
  return { n, media, mediana, s, min: o[0], max: o[n - 1] };
}
const f1 = (x) => x.toFixed(1).replace(".", ",");

/** Statistiche di c_u per strato (correla → aggrega) e c_u dalle mediane di q_c e σv0 (aggrega → correla), con riepilogo in una riga. */
export function statisticheCuCptm(p) {
  const R = righeCptm(p), C = cuCptmLetture(p).righe;
  return [...(p.strati ?? [])].sort((a, b) => a.z_da_m - b.z_da_m).map((s) => {
    const idx = C.map((c, i) => (c.cu !== null && c.strato === s.id ? i : -1)).filter((i) => i >= 0);
    const cu = descrittive(idx.map((i) => C[i].cu));
    const cuMax = descrittive(idx.map((i) => C[i].cu_nkmax).filter((v) => v !== null));
    const qcMed = descrittive(idx.map((i) => R[i].qc_kPa)).mediana, svMed = descrittive(idx.map((i) => C[i].sigma_v0)).mediana;
    const daMediane = cu.n ? calcolaCuCptm(qcMed, svMed, s.N_k) : null;
    let riepilogo = null;
    if (cu.n) {
      const intervallo = cuMax.n ? ` (con N_k,max ${String(s.N_k_max).replace(".", ",")}: ${f1(cuMax.media)} kPa)` : "";
      riepilogo = `Strato ${s.id}${s.natura ? " – " + s.natura : ""} – N_k ${String(s.N_k).replace(".", ",")} (${ETICHETTE_ORIGINE_NK[s.N_k_origine]}) – ` +
        `c_u media ${f1(cu.media)} kPa${intervallo} (n = ${cu.n}) – bozza`;
    }
    return { id: s.id, z_da_m: s.z_da_m, z_a_m: s.z_a_m, natura: s.natura ?? "", N_k: s.N_k ?? null, cu, cu_nkmax: cuMax, cu_da_mediane: daMediane, riepilogo };
  });
}

/** Avvisi in testa: strati coesivi senza N_k utilizzabile. */
export function avvisiCuCptm(p) {
  return [...(p.strati ?? [])].filter((s) => coesivo(s) && motivoNk(s)).map((s) =>
    `Strato ${s.id}${s.natura ? " – " + s.natura : ""}: ${motivoNk(s)}; c_u non calcolata (campo N_k nella tabella degli strati).`);
}

/** Pannello del profilo «c_u (bozza)»: punti con N_k e, se dichiarato, con N_k,max. */
export function pannelloCuCptm(p) {
  const R = righeCptm(p), C = cuCptmLetture(p).righe;
  return { id: "cu", etichetta: "c_u (kPa, bozza)", punti: C.map((c, i) => (c.cu === null ? null : { x: c.cu, y: R[i].z_m })).filter(Boolean),
    punti_alt: C.map((c, i) => (c.cu_nkmax === null ? null : { x: c.cu_nkmax, y: R[i].z_m })).filter(Boolean) };
}

/** Copia N_k, N_k,max, origine e motivazione dallo strato `id` agli strati con lo stesso retino effettivo; restituisce gli id aggiornati. */
export function copiaNk(p, id, retinoDi) {
  const src = (p.strati ?? []).find((s) => s.id === id); if (!src) return [];
  const r = retinoDi(src)?.retino?.id; if (!r) return [];
  const fatti = [];
  for (const s of p.strati) if (s !== src && retinoDi(s)?.retino?.id === r) {
    for (const k of ["N_k", "N_k_max", "N_k_origine", "N_k_motivazione"]) { if (src[k] === undefined || src[k] === null) delete s[k]; else s[k] = src[k]; }
    fatti.push(s.id);
  }
  return fatti;
}
