// Modello dati della prova DP. Il file JSON contiene SOLO dati di input (grezzi e dichiarati).
// Le colonne derivate (N60, (N1)60, Nr, R_pd, parametri) esistono nella riga calcolata,
// vuote (null) finché la voce non è calcolabile, e non vengono mai salvate.
import { ORIGINI_ER, erNonValido } from "../moduli/n60e.js";
import { CASI_E, phiLetture, cuLetture, eLetture } from "../moduli/km1990.js";
import { validaCptm } from "./cptm.js";
import { sceltaRetinoValida } from "./retini.js";
import { genesiValida, GENESI } from "./genesi.js";
import { COMPORTAMENTI } from "./comportamento.js";
export const VERSIONE_SCHEMA = 1;
export const STATI_LETTURA = ["valida", "preforo", "rifiuto", "mancante"];
// Soglie sul numero di letture per strato (scelte di progetto, modificabili e salvate come dato dichiarato).
export const SOGLIE_PREDEFINITE = Object.freeze({ soglia_poco_rappresentative: 5, soglia_limitato: 10 });

export function nuovaProva() {
  return {
    versione_schema: VERSIONE_SCHEMA,
    id: "", cantiere: "", data_prova: "", note: "",
    strumento: {
      classe: null, preset: null, m_maglio_kg: null, h_caduta_m: null, A_punta_m2: null,
      angolo_punta_deg: null, passo_m: null, m_aste_per_m_kg_m: null, lunghezza_aste_m: null,
      m_incudine_guida_kg: null,
      // E_R (v0.3): rapporto energetico del penetrometro DP in %, senza default; facoltativo nei file v0.2
      E_R_percento: null, E_R_origine: null, E_R_motivazione: "",
      rivestimento_usato: false, H_rivestimento_m: null, // H': caduta sul rivestimento
      note: "",
    },
    letture: [],            // { z_m, N (=Np, colpi punta), Nr (colpi rivestimento, 0 se non usato), stato, assegnazione? (null | id strato | "esclusa") }
    strati: [],             // { id, z_da_m, z_a_m, natura, retino_carg? (v0.5.1), gamma_kN_m3, gamma_sat_kN_m3, note, caso_E? (v0.4.2: null | con_fini | pulite_NC | pulite_OC), genesi?, PI? (v1.0) }
    falda: { quota_m: null, non_rilevata: false, note: "" }, // non_rilevata: facoltativo (v0.2), u0 = 0
    parametri_scelti: {},   // scelte motivate dell'utente per voce abilitata; vuoto in v0.1
    impostazioni_statistiche: { ...SOGLIE_PREDEFINITE }, // facoltativo nei file: se assente valgono le predefinite
  };
}

const num = (x) => typeof x === "number" && Number.isFinite(x);

export function valida(p) {
  const err = [];
  // tipi di primo livello prima di iterare: un JSON con tipi errati dà errori leggibili, non eccezioni
  const ogg = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  if (!ogg(p)) return ["la prova deve essere un oggetto JSON"];
  for (const k of ["strumento", "falda"]) if (p[k] != null && !ogg(p[k])) err.push(`${k}: deve essere un oggetto`);
  for (const k of ["letture", "strati"]) {
    if (p[k] != null && !Array.isArray(p[k])) err.push(`${k}: deve essere un elenco`);
    else (p[k] ?? []).forEach((x, i) => { if (!ogg(x)) err.push(`${k}[${i}]: deve essere un oggetto`); });
  }
  if (p.impostazioni_statistiche != null && !ogg(p.impostazioni_statistiche)) err.push("impostazioni_statistiche: deve essere un oggetto");
  if (err.length) return err;
  // v0.5.0: le prove CPTM hanno schema 2 e controlli propri; i file DP non hanno `tipo_prova`
  if (p.tipo_prova === "CPTM") return validaCptm(p);
  if (p.tipo_prova !== undefined) return ["tipo_prova non supportato"];
  if (p.versione_schema !== VERSIONE_SCHEMA) err.push("versione_schema non supportata");
  for (const [k, v] of Object.entries(p.strumento ?? {})) {
    if (["classe", "preset", "note"].includes(k)) continue;
    if (k === "E_R_percento") { if (v !== null && erNonValido(v)) err.push("strumento.E_R_percento: E_R non valido (0 < E_R ≤ 100 %)"); continue; }
    if (k === "E_R_origine") { if (v !== null && v !== "" && !ORIGINI_ER.includes(v)) err.push("strumento.E_R_origine: ammessi solo «misurato» o «dichiarato»"); continue; }
    if (k === "E_R_motivazione") { if (typeof v !== "string") err.push("strumento.E_R_motivazione: deve essere un testo"); continue; }
    if (k === "rivestimento_usato") { if (typeof v !== "boolean") err.push("strumento.rivestimento_usato: deve essere vero/falso"); continue; }
    if (v !== null && !(num(v) && v > 0)) err.push(`strumento.${k}: valore non valido`);
  }
  let zPrec = -Infinity;
  (p.letture ?? []).forEach((r, i) => {
    if (!num(r.z_m) || r.z_m < 0) err.push(`letture[${i}]: profondità non valida`);
    else if (r.z_m <= zPrec) err.push(`letture[${i}]: profondità non crescente`);
    else zPrec = r.z_m;
    if (!STATI_LETTURA.includes(r.stato)) err.push(`letture[${i}]: stato non valido`);
    else if (r.stato === "valida" && (r.N === null || r.N === undefined)) err.push(`letture[${i}]: N da inserire`);
    else if (r.stato === "valida" && !(Number.isInteger(r.N) && r.N >= 0)) err.push(`letture[${i}]: N non valido`);
    else if (r.stato !== "valida" && r.N !== null) err.push(`letture[${i}]: N deve essere null se lo stato non è valida`);
    const riv = p.strumento?.rivestimento_usato === true;
    if (r.stato === "valida") {
      if (riv && (r.Nr === null || r.Nr === undefined)) err.push(`letture[${i}]: Nr da inserire (prova con rivestimento)`);
      else if (!(Number.isInteger(r.Nr) && r.Nr >= 0)) err.push(`letture[${i}]: Nr non valido`);
      else if (!riv && r.Nr !== 0) err.push(`letture[${i}]: Nr deve essere 0 se non è usato il rivestimento`);
    } else if (r.Nr !== null && r.Nr !== undefined && r.Nr !== 0) err.push(`letture[${i}]: Nr deve essere nullo se lo stato non è valida`);
    // assegnazione (facoltativa): scelta del geologo per le letture a cavallo di un limite di strato
    const ass = r.assegnazione ?? null;
    if (ass !== null) {
      if (r.stato !== "valida") err.push(`letture[${i}]: assegnazione ammessa solo per le letture valide`);
      else if (ass !== "esclusa" && !(p.strati ?? []).some((s) => s.id === ass)) err.push(`letture[${i}]: assegnazione a uno strato inesistente`);
    }
  });
  const ids = (p.strati ?? []).map((s) => s.id);
  if (new Set(ids).size !== ids.length) err.push("strati: id duplicato");
  const st = [...(p.strati ?? [])].sort((a, b) => a.z_da_m - b.z_da_m);
  st.forEach((s, i) => {
    if (!(num(s.z_da_m) && num(s.z_a_m) && s.z_da_m >= 0 && s.z_a_m > s.z_da_m)) err.push(`strati[${i}]: intervallo non valido`);
    if (i > 0 && s.z_da_m < st[i - 1].z_a_m) err.push(`strati[${i}]: sovrapposto al precedente`);
    for (const g of ["gamma_kN_m3", "gamma_sat_kN_m3"]) if (s[g] !== null && !(num(s[g]) && s[g] > 0)) err.push(`strati[${i}].${g}: non valido`);
    // caso di E′ (v0.4.2, facoltativo nel file): dato di ingresso senza default
    if (s.caso_E !== undefined && s.caso_E !== null && !CASI_E.includes(s.caso_E))
      err.push(`strati[${i}].caso_E: ammessi solo «con_fini», «pulite_NC», «pulite_OC» o vuoto`);
    // retino CARG scelto (v0.5.1, facoltativo): assente/null = automatico dalla natura
    if (!sceltaRetinoValida(s.retino_carg)) err.push(`strati[${i}].retino_carg: retino non previsto (sigla CARG dello Strato 18, «nessuno» o vuoto)`);
    // v1.0 (scheda del 15/12/2026): genesi (C1) e indice di plasticità PI in % (B2), facoltativi, senza default
    // v1.1 (A5): comportamento dello strato e motivazione, facoltativi
    if (s.comportamento !== undefined && s.comportamento !== null && !COMPORTAMENTI.includes(s.comportamento)) err.push(`strati[${i}].comportamento: ammessi solo «sabbioso», «coesivo» o campo assente`);
    if (s.comportamento_motivazione !== undefined && s.comportamento_motivazione !== null && typeof s.comportamento_motivazione !== "string") err.push(`strati[${i}].comportamento_motivazione: deve essere un testo`);
    if (!genesiValida(s.genesi)) err.push(`strati[${i}].genesi: ammesse solo ${GENESI.map((g) => "«" + g + "»").join(", ")} o vuoto`);
    if (s.PI !== undefined && s.PI !== null && !(num(s.PI) && s.PI >= 0 && s.PI <= 200)) err.push(`strati[${i}].PI: non valido (numero tra 0 e 200 %)`);
  });
  const q = p.falda?.quota_m;
  if (q !== null && !(num(q) && q >= 0)) err.push("falda.quota_m non valida");
  const nr = p.falda?.non_rilevata;
  if (nr !== undefined && typeof nr !== "boolean") err.push("falda.non_rilevata: deve essere vero/falso");
  else if (nr === true && q !== null) err.push("falda: quota indicata e falda «non rilevata» insieme");
  const is = p.impostazioni_statistiche;
  if (is !== undefined) {
    const a = is?.soglia_poco_rappresentative, b = is?.soglia_limitato;
    if (!(Number.isInteger(a) && a >= 1 && Number.isInteger(b) && b >= 1)) err.push("statistiche: soglia non valida (intero ≥ 1)");
    else if (a > b) err.push("statistiche: la soglia «poco rappresentative» non può superare la soglia «limitato»");
  }
  return err;
}

// Riga calcolata: misure + colonne derivate vuote. Le derivate si riempiono solo se calcolabili.
// R_pd (calcolabile con avvertenza, v1.0.4): q_d in MPa calcolata a ogni chiamata, mai salvata.
import { rpdLetture } from "../moduli/rpd.js";
import { calcolabile } from "../catalogo/catalogo.js";
import { tensioniLetture } from "../moduli/tensioni.js";
import { nsptEqLetture } from "../moduli/nspteq.js";
import { cnLetture } from "../moduli/cn.js";
import { n60eLetture } from "../moduli/n60e.js";
import { n160eLetture } from "../moduli/n160e.js";
import { drLetture } from "../moduli/dr.js";
export function righeCalcolate(p) {
  const rpd = calcolabile("R_pd") ? rpdLetture(p).righe : [];
  const ten = tensioniLetture(p).righe; // σv0, u0, σ′v0 in kPa (v0.2), mai salvate
  const cn = calcolabile("C_N") ? cnLetture(p).righe : []; // calcolabile con avvertenza dalla v1.0.4 (v0.3), non applicato a N, mai salvato
  const nspt = calcolabile("N_SPT_eq") ? nsptEqLetture(p).righe : []; // calcolabile con avvertenza dalla v1.0.4 (introdotto in bozza), energia teorica (v0.2), mai salvato
  const n60e = calcolabile("N60_E") ? n60eLetture(p).righe : []; // calcolabile con avvertenza dalla v1.0.4 (introdotto in bozza), sola correzione energetica (v0.3), mai salvato
  const n160e = calcolabile("N1_60_E") ? n160eLetture(p).righe : []; // calcolabile con avvertenza dalla v1.0.4 (introdotto in bozza), C_N · N60,E (v0.3), non è (N1)60, mai salvato
  const dr = calcolabile("I_D") ? drLetture(p).righe : []; // calcolabile con avvertenza dalla v1.0.4 (introdotto in bozza), √[(N1)60,E / 60] (v0.4), rapporto, mai salvato
  const phi = calcolabile("phi") ? phiLetture(p).righe : []; // calcolabile con avvertenza dalla v1.0.4 (introdotto in bozza), Kulhawy & Mayne 1990 eq. 4-11 (v0.4.2), °, mai salvato
  const cu = calcolabile("S_u") ? cuLetture(p).righe : []; // calcolabile con avvertenza dalla v1.0.4 (introdotto in bozza), eq. 4-59 (v0.4.2), kPa, mai salvato
  const ed = calcolabile("E_ds") ? eLetture(p).righe : []; // calcolabile con avvertenza dalla v1.0.4 (introdotto in bozza), eq. 5-26a–c (v0.4.2), MPa, mai salvato
  return p.letture.map((r, i) => ({
    z: r.z_m, N: r.N, Nr: r.Nr ?? null, stato: r.stato,
    sigma_v0: ten[i].sigma_v0, u0: ten[i].u0, sigma_v0_eff: ten[i].sigma_v0_eff, C_N: cn[i]?.valore ?? null,
    N60: null, N1_60: null, R_pd: rpd[i]?.qd != null ? rpd[i].qd / 1e6 : null, N_SPT_eq: nspt[i]?.valore ?? null,
    N60_E: n60e[i]?.valore ?? null, N1_60_E: n160e[i]?.valore ?? null,
    I_D: dr[i]?.valore ?? null, phi: phi[i]?.valore ?? null, S_u: cu[i]?.valore ?? null, E_ds: ed[i]?.valore ?? null, moduli: null,
  }));
}

export const serializza = (p) => JSON.stringify(p, null, 2);
export function deserializza(testo) {
  const p = JSON.parse(testo);
  const e = valida(p);
  if (e.length) throw new Error("File non valido: " + e.join("; "));
  return p;
}
