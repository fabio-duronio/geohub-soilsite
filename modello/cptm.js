// Prova CPT a punta meccanica (CPTM), v0.5.0 – specifica approvata il 12/12/2026 (claude/soilsite-v050-cpt-specifica.md, D1–D3).
// Archivio delle letture q_c e f_s con R_f e statistiche per strato; nessuna correlazione. Il file JSON contiene SOLO dati
// di input; R_f, le unità convertite e le statistiche si ricalcolano a ogni chiamata e non si salvano.
// Modulo autonomo (nessuna dipendenza dal modello DP): i file DP restano alla versione di schema 1.
import { sceltaRetinoValida } from "./retini.js"; // retini condivisi con la DP (colonna stratigrafica)
import { genesiValida, GENESI } from "./genesi.js";
import { COMPORTAMENTI } from "./comportamento.js";
export const VERSIONE_SCHEMA_CPTM = 2;
export const STATI_CPTM = ["valida", "preforo", "rifiuto", "mancante"];
export const TIPI_PUNTA = ["con_manicotto", "senza_manicotto"];
export const ASTE_INTERNE = ["si", "no", "non_noto"];
// Fattori di conversione in kPa (1 kg/cm² = 98,0665 kPa); il calcolo avviene in kPa.
export const UNITA_KPA = Object.freeze({ kPa: 1, MPa: 1000, "kg/cm2": 98.0665 });
import { TOLLERANZA_PASSO_M, entroTolleranza } from "./tolleranze.js";
export { TOLLERANZA_PASSO_M };
// v0.5.2 (c_u da CPTM, specifica del 14/12/2026): origini ammesse del fattore di cono N_k dichiarato per strato.
export const ORIGINI_NK = Object.freeze(["tarato_in_sito", "da_letteratura"]);

export const DICHIARAZIONE_CPTM =
  "Prova penetrometrica statica con punta meccanica (CPTM): q_c e f_s sono i valori forniti dall'operatore, senza correzioni dell'app. " +
  "L'attrito laterale f_s della punta meccanica non è confrontabile con quello del cono elettrico (ASTM D3441-98, Nota 1 e §1.3): è misurato dietro la punta " +
  "e la separazione tra resistenza di punta e attrito laterale risulta non completa. " +
  "Il rapporto R_f è un rapporto di attrito meccanico e non si usa con grafici o correlazioni del cono elettrico. " +
  "Nessuna correlazione di SoilSite userà f_s senza una conversione dichiarata. " +
  "La coincidenza di quota tra q_c e f_s nella stessa riga è una convenzione di modello, non una geometria: f_s è misurata dietro la punta.";

const num = (x) => typeof x === "number" && Number.isFinite(x);
const ogg = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const virgola = (x) => String(Math.round(x * 1e6) / 1e6).replace(".", ",");

export function nuovaProvaCptm() {
  return {
    versione_schema: VERSIONE_SCHEMA_CPTM, tipo_prova: "CPTM",
    id: "", cantiere: "", data_prova: "", note: "",
    strumento: {
      tipo_punta: null,              // con_manicotto | senza_manicotto
      passo_nominale_m: null,        // facoltativo
      unita: null,                   // kPa | MPa | kg/cm2 (obbligatoria, nessun default)
      qc_corretta_aste_interne: "non_noto", // D1: campo informativo (si | no | non_noto); nessuna correzione in app
      Ct: null,                      // D2: C_t dichiarato, solo informativo, non usato nei calcoli
      note: "",
    },
    letture: [],   // { z_m, qc, fs, stato, assegnazione? (null | id strato | "esclusa") } – qc e fs nell'unità dichiarata
    strati: [],    // { id, z_da_m, z_a_m, natura, retino_carg? (v0.5.1), gamma_kN_m3, gamma_sat_kN_m3, note,
                   //   N_k?, N_k_max?, N_k_origine?, N_k_motivazione? (v0.5.2, facoltativi, senza default),
                   //   genesi?, compressibilita?, OCR?, alfa_M?, alfa_M_origine?, alfa_M_motivazione? (v1.0, facoltativi, senza default) }
    falda: { quota_m: null, non_rilevata: false, note: "" },
  };
}

export function validaCptm(p) {
  const err = [];
  if (!ogg(p)) return ["la prova deve essere un oggetto JSON"];
  for (const k of ["strumento", "falda"]) if (p[k] != null && !ogg(p[k])) err.push(`${k}: deve essere un oggetto`);
  for (const k of ["letture", "strati"]) {
    if (p[k] != null && !Array.isArray(p[k])) err.push(`${k}: deve essere un elenco`);
    else (p[k] ?? []).forEach((x, i) => { if (!ogg(x)) err.push(`${k}[${i}]: deve essere un oggetto`); });
  }
  if (err.length) return err;
  if (p.tipo_prova !== "CPTM") err.push("tipo_prova non supportato");
  if (p.versione_schema !== VERSIONE_SCHEMA_CPTM) err.push("versione_schema non supportata");
  const s = p.strumento ?? {};
  if (s.tipo_punta !== null && s.tipo_punta !== undefined && !TIPI_PUNTA.includes(s.tipo_punta)) err.push("strumento.tipo_punta: tipo di punta non valido (con_manicotto o senza_manicotto)");
  if (!Object.hasOwn(UNITA_KPA, s.unita ?? "")) err.push("strumento.unita: unità non dichiarata o non ammessa (kPa, MPa, kg/cm²)");
  if (s.passo_nominale_m !== null && s.passo_nominale_m !== undefined && !(num(s.passo_nominale_m) && s.passo_nominale_m > 0)) err.push("strumento.passo_nominale_m: valore non valido");
  if (s.qc_corretta_aste_interne !== undefined && !ASTE_INTERNE.includes(s.qc_corretta_aste_interne)) err.push("strumento.qc_corretta_aste_interne: ammessi solo «si», «no» o «non_noto» (aste interne)");
  if (s.Ct !== null && s.Ct !== undefined && !(num(s.Ct) && s.Ct > 0)) err.push("strumento.Ct: C_t non valido");
  const ids = (p.strati ?? []).map((x) => x.id);
  let zPrec = -Infinity;
  (p.letture ?? []).forEach((r, i) => {
    if (!num(r.z_m) || r.z_m < 0) err.push(`letture[${i}]: profondità non valida`);
    else if (r.z_m <= zPrec) err.push(`letture[${i}]: profondità non crescente`);
    else zPrec = r.z_m;
    if (!STATI_CPTM.includes(r.stato)) { err.push(`letture[${i}]: stato non valido`); return; }
    for (const [k, nome] of [["qc", "q_c"], ["fs", "f_s"]]) {
      const v = r[k];
      if (r.stato === "valida") {
        if (v === null || v === undefined) { if (k === "qc") err.push(`letture[${i}]: ${nome} da inserire`); }
        else if (!(num(v) && v >= 0)) err.push(`letture[${i}]: ${nome} non valido (numero ≥ 0)`);
      } else if (v !== null && v !== undefined) err.push(`letture[${i}]: ${nome} deve essere null se lo stato non è valida`);
    }
    const a = r.assegnazione ?? null;
    if (a !== null) {
      if (r.stato !== "valida") err.push(`letture[${i}]: assegnazione ammessa solo per le letture valide`);
      else if (a !== "esclusa" && !ids.includes(a)) err.push(`letture[${i}]: assegnazione a uno strato inesistente`);
    }
  });
  if (new Set(ids).size !== ids.length) err.push("strati: id duplicato");
  const st = [...(p.strati ?? [])].sort((a, b) => a.z_da_m - b.z_da_m);
  st.forEach((x, i) => {
    if (!(num(x.z_da_m) && num(x.z_a_m) && x.z_da_m >= 0 && x.z_a_m > x.z_da_m)) err.push(`strati[${i}]: intervallo non valido`);
    if (i > 0 && x.z_da_m < st[i - 1].z_a_m) err.push(`strati[${i}]: sovrapposto al precedente`);
    for (const g of ["gamma_kN_m3", "gamma_sat_kN_m3"]) if (x[g] !== null && x[g] !== undefined && !(num(x[g]) && x[g] > 0)) err.push(`strati[${i}].${g}: non valido`);
    // retino CARG scelto (v0.5.1, facoltativo): assente/null = automatico dalla natura
    if (!sceltaRetinoValida(x.retino_carg)) err.push(`strati[${i}].retino_carg: retino non previsto (sigla CARG dello Strato 18, «nessuno» o vuoto)`);
    // fattore di cono N_k (v0.5.2, facoltativo): numero > 0; N_k,max ≥ N_k e solo con N_k; origine tra quelle ammesse
    const vuoto = (v) => v === null || v === undefined;
    if (!vuoto(x.N_k) && !(num(x.N_k) && x.N_k > 0)) err.push(`strati[${i}].N_k: non valido (numero > 0)`);
    if (!vuoto(x.N_k_max)) {
      if (!(num(x.N_k_max) && x.N_k_max > 0)) err.push(`strati[${i}].N_k_max: non valido (numero > 0)`);
      else if (vuoto(x.N_k)) err.push(`strati[${i}].N_k_max: ammesso solo con N_k`);
      else if (num(x.N_k) && x.N_k_max < x.N_k) err.push(`strati[${i}].N_k_max: deve essere ≥ N_k`);
    }
    if (!vuoto(x.N_k_origine) && !ORIGINI_NK.includes(x.N_k_origine)) err.push(`strati[${i}].N_k_origine: ammessi solo «tarato_in_sito» o «da_letteratura»`);
    if (!vuoto(x.N_k_motivazione) && typeof x.N_k_motivazione !== "string") err.push(`strati[${i}].N_k_motivazione: deve essere un testo`);
    // v1.0 (scheda del 15/12/2026): genesi, compressibilità e OCR (Dr, φ′, M sabbie), α di M dei coesivi; facoltativi, senza default
    // v1.1 (A5): comportamento dello strato e motivazione, facoltativi
    if (x.comportamento !== undefined && x.comportamento !== null && !COMPORTAMENTI.includes(x.comportamento)) err.push(`strati[${i}].comportamento: ammessi solo «sabbioso», «coesivo» o campo assente`);
    if (x.comportamento_motivazione !== undefined && x.comportamento_motivazione !== null && typeof x.comportamento_motivazione !== "string") err.push(`strati[${i}].comportamento_motivazione: deve essere un testo`);
    if (!genesiValida(x.genesi)) err.push(`strati[${i}].genesi: ammesse solo ${GENESI.map((g) => "«" + g + "»").join(", ")} o vuoto`);
    if (!vuoto(x.compressibilita) && !["bassa", "media", "alta"].includes(x.compressibilita)) err.push(`strati[${i}].compressibilita: ammesse solo «bassa», «media» o «alta»`);
    if (!vuoto(x.OCR) && !(num(x.OCR) && x.OCR >= 1)) err.push(`strati[${i}].OCR: non valido (numero ≥ 1)`);
    if (!vuoto(x.alfa_M) && !(num(x.alfa_M) && x.alfa_M > 0)) err.push(`strati[${i}].alfa_M: non valido (numero > 0)`);
    if (!vuoto(x.alfa_M_origine) && !ORIGINI_NK.includes(x.alfa_M_origine)) err.push(`strati[${i}].alfa_M_origine: ammessi solo «tarato_in_sito» o «da_letteratura»`);
    if (!vuoto(x.alfa_M_motivazione) && typeof x.alfa_M_motivazione !== "string") err.push(`strati[${i}].alfa_M_motivazione: deve essere un testo`);
  });
  const q = p.falda?.quota_m;
  if (q !== null && q !== undefined && !(num(q) && q >= 0)) err.push("falda.quota_m non valida");
  return err;
}

/** R_f (%) = f_s / q_c × 100 (ASTM D3441-98, §3.1.7); solo con q_c > 0 e f_s presente, altrimenti null (mai 0). */
export function rf(qc, fs) {
  if (!num(qc) || !num(fs) || qc <= 0 || fs < 0) return null;
  return (fs / qc) * 100;
}

// Assegnazione per quota (D3: la riga resta alla propria z). Limite comune a due strati = «a cavallo», con scelta facoltativa.
function assegna(p, r) {
  const st = [...(p.strati ?? [])].sort((a, b) => a.z_da_m - b.z_da_m), ultimo = st.at(-1);
  if (r.stato !== "valida") return { strato: null, assegnazione_stato: "non_applicabile" };
  const a = r.assegnazione ?? null;
  // v1.0.2 (audit 4, D2/M7): quota sul limite tra due strati entro 1 mm (stessa tolleranza del passo)
  const limite = num(r.z_m) && st.some((x) => x !== ultimo && entroTolleranza(x.z_a_m, r.z_m));
  if (limite) {
    if (a === "esclusa") return { strato: null, assegnazione_stato: "esclusa" };
    if (a !== null) return { strato: a, assegnazione_stato: "scelta" };
    return { strato: null, assegnazione_stato: "a_cavallo" };
  }
  const x = st.find((y) => y.z_da_m < r.z_m && (r.z_m <= y.z_a_m || (y === ultimo && entroTolleranza(y.z_a_m, r.z_m))))
    ?? (st[0] && st[0].z_da_m === 0 && num(r.z_m) && entroTolleranza(r.z_m, 0) ? st[0] : null);
  if (a === "esclusa") return { strato: null, assegnazione_stato: "esclusa" };
  return x ? { strato: x.id, assegnazione_stato: "assegnata" } : { strato: null, assegnazione_stato: "non_assegnata" };
}

/** Righe calcolate: q_c e f_s in kPa, R_f, motivo se R_f manca, strato. Nulla viene salvato. */
export function righeCptm(p) {
  const k = UNITA_KPA[p.strumento?.unita] ?? NaN;
  return (p.letture ?? []).map((r) => {
    const valida = r.stato === "valida";
    const qc = valida && num(r.qc) ? r.qc * k : null, fs = valida && num(r.fs) ? r.fs * k : null;
    const val = rf(qc, fs);
    let motivo = null;
    if (val === null) motivo = !valida ? `lettura ${r.stato}: nessun valore` : qc === null ? "q_c da inserire" : qc === 0 ? "q_c nulla" : "f_s non inserita";
    return { z_m: r.z_m, stato: r.stato, qc_kPa: qc, fs_kPa: fs, rf: val, motivo, ...assegna(p, r) };
  });
}

/** Avvisi non bloccanti: D1 (aste interne) e passo nominale (scarto > 1 mm tra quote valide consecutive). */
export function avvisiCptm(p) {
  const av = [], s = p.strumento ?? {};
  if (s.qc_corretta_aste_interne === "no")
    av.push("q_c dichiarata non corretta per il peso delle aste interne (ASTM D3441-98, §7.8.2): l'app non applica alcuna correzione; verificare i valori con chi ha eseguito la prova.");
  if (num(s.passo_nominale_m)) {
    const L = (p.letture ?? []).filter((r) => r.stato === "valida" && num(r.z_m));
    for (let i = 1; i < L.length; i++) {
      const d = L[i].z_m - L[i - 1].z_m;
      if (!entroTolleranza(d, s.passo_nominale_m))
        av.push(`passo nominale ${virgola(s.passo_nominale_m)} m: tra le quote ${virgola(L[i - 1].z_m)} e ${virgola(L[i].z_m)} m la differenza è ${virgola(d)} m.`);
    }
  }
  return av;
}

function descrittive(v) {
  const n = v.length;
  if (!n) return { n: 0, media: null, mediana: null, s: null, min: null, max: null };
  const o = [...v].sort((a, b) => a - b), media = o.reduce((t, x) => t + x, 0) / n;
  const mediana = n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2;
  const s = n < 2 ? null : Math.sqrt(o.reduce((t, x) => t + (x - media) ** 2, 0) / (n - 1));
  return { n, media, mediana, s, min: o[0], max: o[n - 1] };
}

/** Statistiche per strato su q_c, f_s (kPa) e R_f (%) delle letture valide assegnate; la media di R_f è la media delle righe. */
export function statisticheCptm(p) {
  const R = righeCptm(p);
  return [...(p.strati ?? [])].sort((a, b) => a.z_da_m - b.z_da_m).map((x) => {
    const d = R.filter((r) => r.stato === "valida" && r.strato === x.id && (r.assegnazione_stato === "assegnata" || r.assegnazione_stato === "scelta"));
    const col = (k) => d.map((r) => r[k]).filter((v) => v !== null);
    return { id: x.id, z_da_m: x.z_da_m, z_a_m: x.z_a_m, natura: x.natura ?? "", qc: descrittive(col("qc_kPa")), fs: descrittive(col("fs_kPa")), rf: descrittive(col("rf")) };
  });
}

/** Dati del profilo: tre pannelli (q_c, f_s, R_f) in funzione di z; punti solo per le letture valide con il dato. */
export function datiProfiloCptm(p) {
  const R = righeCptm(p), zmax = Math.max(1, Math.ceil(Math.max(0, ...R.map((r) => r.z_m), ...(p.strati ?? []).map((s) => s.z_a_m ?? 0))));
  const serie = (k) => R.filter((r) => r[k] !== null).map((r) => ({ x: r[k], y: r.z_m }));
  return { asseY: { max: zmax, etichetta: "Profondità z (m)" }, pannelli: [
    { id: "qc", etichetta: "q_c (kPa)", punti: serie("qc_kPa") }, { id: "fs", etichetta: "f_s (kPa)", punti: serie("fs_kPa") },
    { id: "rf", etichetta: "R_f (%) – rapporto di attrito meccanico", punti: serie("rf") }],
    strati: (p.strati ?? []).map((s, i) => ({ id: s.id, z_da: s.z_da_m, z_a: s.z_a_m, alterna: i % 2 === 1 })),
    falda: num(p.falda?.quota_m) ? { quota: p.falda.quota_m } : null };
}
