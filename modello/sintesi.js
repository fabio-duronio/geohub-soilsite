// Sintesi dei parametri stimati per strato, profili e quadro delle correlazioni (v1.0, scheda approvata il 15/12/2026, D1).
// Funzione pura, per l'interfaccia e per la sezione del rapporto; nulla si salva. v1.0.4: voci «calcolabili con avvertenza», sezione inclusa per impostazione.
// Per ogni strato e parametro: letture valide assegnate, numero di valori validi, media, s (n − 1), min, max (correla → aggrega),
// valore dagli ingressi medi (aggrega → correla), differenza, e motivi degli eventuali «—» con il loro conteggio.
import { comportamentoDichiarato } from "./comportamento.js";
import { assegnaLetture, fmt } from "./strati.js";
import { calcolaDescrittive } from "./statistiche.js";
import { righeCptm, datiProfiloCptm } from "./cptm.js";
import { datiColonna } from "./colonna.js";
import { tensioniLetture } from "../moduli/tensioni.js";
import { n60eLetture } from "../moduli/n60e.js";
import { drLetture, calcolaDr } from "../moduli/dr.js";
import { calcolaCN } from "../moduli/cn.js";
import { phiLetture, cuLetture, eLetture, mLetture, calcolaPhi, calcolaCu, calcolaE, calcolaMdp, fDaPI } from "../moduli/km1990.js";
import { cuCptmLetture, calcolaCuCptm } from "../moduli/cu-cptm.js";
import { cptmSabbieLetture, qcElettrica, calcolaDrCptm, calcolaPhiCptm, alfaSabbie, calcolaM, Q_C, coesivo } from "../moduli/cptm-sabbie.js";

export const TITOLO_SINTESI = "Parametri stimati da correlazione";
// v1.0.4 (scheda approvata il 16/12/2026): tolta la conferma di stampa; l'avvertenza resta in testa alla sezione.
export const AVVERTENZA_PARAMETRI = "Avvertenza: valori stimati da correlazioni empiriche, calcolabili con avvertenza. Non sono valori misurati, " +
  "né caratteristici né di progetto: l'utente verifica dati, applicabilità e risultati; la scelta dei valori caratteristici resta del progettista " +
  "(NTC 2018, §6.2.2; Circolare n. 7/2019, C6.2.2.3 e C6.2.2.4).";
export const NOTA_SINTESI = "Correla → aggrega: statistiche dei valori di riga (n validi, media, s con divisore n − 1, min, max). " +
  "Aggrega → correla: parametro calcolato dagli ingressi medi delle stesse righe. La differenza è mostrata sempre; nessun valore caratteristico (NTC 2018, §6.2.2).";

// Categorie della tabella dei risultati (intestazioni di gruppo) e voci del profilo a scelta.
export const CATEGORIE = Object.freeze({ tensioni: "Tensioni", resistenza: "Resistenza", deformabilita: "Deformabilità", avvisi: "Avvisi" });
export const PARAMETRI_DP = Object.freeze([
  { id: "dr", etichetta: "Dr (%)", categoria: "resistenza" }, { id: "phi", etichetta: "φ′ (°)", categoria: "resistenza" },
  { id: "cu", etichetta: "c_u (kPa)", categoria: "resistenza" }, { id: "e", etichetta: "E′ (MPa)", categoria: "deformabilita" },
  { id: "m", etichetta: "M (MPa)", categoria: "deformabilita" }]);
export const PARAMETRI_CPTM = Object.freeze([
  { id: "dr", etichetta: "Dr (%)", categoria: "resistenza" }, { id: "phi", etichetta: "φ′ (°)", categoria: "resistenza" },
  { id: "cu", etichetta: "c_u (kPa)", categoria: "resistenza" }, { id: "m", etichetta: "M (MPa)", categoria: "deformabilita" }]);

// Quadro delle correlazioni (D1 c): grandezza, formula, fonte con equazione e pagina, ingressi, limiti e avvisi.
const KM = "Kulhawy & Mayne (1990), EPRI EL-6800";
export const QUADRO_DP = Object.freeze([
  ["Dr", "Dr = √[(N1)60,E / 60]", "Skempton (1986), Géotechnique 36(3), p. 444 e p. 446", "(N1)60,E = C_N·N60,E; C_N di Youd, Idriss et al. (2001), eq. 9", "sabbie NC; avviso fuori da 0,35–0,85 e da 49–245 kPa"],
  ["φ′", "φ′ = tan⁻¹[N60,E / (12,2 + 20,3·σ′v0/pa)]^0,34", `${KM}, eq. 4-11, p. 4-14`, "N60,E, σ′v0", "terreni granulari; avviso sotto 2 m"],
  ["c_u", "c_u = 0,06·pa·N60,E", `${KM}, eq. 4-59, p. 4-53`, "N60,E", "terreni coesivi; correlazione debole"],
  ["E′", "E′ = k·pa·N60,E (k = 5, 10, 15)", `${KM}, eq. 5-26a–c, pp. 5-17 e 5-18`, "N60,E, caso dello strato", "sabbie; stima di primo ordine"],
  ["M", "M = f·pa·N60,E, f dalla Fig. 6-9", `${KM}, eq. 6-13, p. 6-8; Fig. 6-9, p. 6-9`, "N60,E, PI dello strato", "terreni coesivi; valori letti dalla Fig. 6-9, precisione ±0,05 (±0,1 vicino a PI 15), interpolati solo tra PI 15 e 65; correlazione poco robusta"],
]);
export const QUADRO_CPTM = Object.freeze([
  ["q_c,E", "(q_c/pa)_E = 0,47·(q_c/pa)_M^1,19", `${KM}, App. B, Fig. B-5, p. B-5`, "q_c meccanica", "solo per Dr, φ′ e M delle sabbie; c_u e M dei coesivi restano su q_c meccanica; avviso fuori da q_c,M/pa 5–300, campo dei dati"],
  ["Dr", "Dr² = (q_c,E/pa)/[305·Q_C·OCR^0,18·(σ′v0/pa)^0,5]", `${KM}, eq. 2-21c, p. 2-33`, "q_c,E, σ′v0, Q_C e OCR dello strato", "sabbie non invecchiate; avviso oltre il 100 %"],
  ["φ′", "φ′ = 17,6 + 11,0·log[(q_c,E/pa)/(σ′v0/pa)^0,5]", `${KM}, Fig. 4-17, p. 4-19`, "q_c,E, σ′v0", "sabbie; avviso fuori da 20–600 dell'ascissa"],
  ["c_u", "c_u = (q_c − σv0)/N_k", `${KM}, eq. 4-61, p. 4-55`, "q_c meccanica, σv0, N_k dello strato", "terreni coesivi; avviso per N_k fuori da 7–18"],
  ["M (sabbie)", "M = α·q_c,E; log α = 1,09 − 0,0075·Dr (OCR = 1) o 1,78 − 0,0122·Dr (OCR > 1)", `${KM}, eq. 5-29, p. 5-20; Fig. 5-16, p. 5-21`, "q_c,E, Dr, OCR", "scelta discreta della curva; avviso per 1 < OCR ≤ 1,5"],
  ["M (coesivi)", "M = α·q_c", `${KM}, eq. 6-14, p. 6-9`, "q_c meccanica, α dello strato", "α dichiarato; avviso fuori da 1–3"],
]);
export const INTESTAZIONE_QUADRO = Object.freeze(["Grandezza", "Formula", "Fonte", "Ingressi", "Campo e avvisi"]);

const f1 = (x) => (x === null || x === undefined ? "—" : (Math.abs(x) < 0.05 ? 0 : x).toFixed(1).replace(".", ",").replace("-", "−")); // segno «−», niente «−0,0»
/** Celle della sintesi di un parametro per uno strato: n validi/n letture, media, s, min, max, aggrega → correla, differenza, motivi dei «—». */
export const celleSintesi = (v) => [`${v.n_validi}/${v.n_letture}`, f1(v.media), v.n_validi === 1 ? "non definita" : f1(v.s), f1(v.min), f1(v.max), f1(v.aggrega), f1(v.differenza),
  v.motivi.map((m) => `${m.motivo} (${m.conteggio})`).join("; ") || "—", v.avvisi.map((m) => `${m.avviso} (${m.conteggio})`).join("; ") || "—"];
export const INTESTAZIONE_SINTESI = ["Strato", "Intervallo (m)", "Natura", "Parametro", "n validi / letture", "Media", "s", "Min", "Max", "Aggrega → correla", "Differenza", "Motivi dei «—»", "Avvisi (letture)"];

// v1.0.1 (impaginazione): sintesi a 8 colonne raggruppata per strato; motivi e avvisi in una nota sotto il parametro
// (a schermo apribile, in stampa sempre visibile). Valori e testi invariati rispetto a righeSintesi.
export const INTESTAZIONE_SINTESI_BREVE = ["Parametro", "Validi / letture", "Media", "s", "Min", "Max", "Aggrega → correla", "Differenza"];
export function tabellaSintesi(S) {
  return S.strati.map((s) => ({
    titolo: `Strato ${s.id} · ${fmt(s.z_da_m)}–${fmt(s.z_a_m)} m · ${s.natura || "natura non indicata"}`,
    righe: S.parametri.map((q) => { const v = s.voci[q.id], c = celleSintesi(v);
      return { celle: [q.etichetta, ...c.slice(0, 7)],
        motivi: v.motivi.map((m) => `${m.motivo} (${m.conteggio})`), avvisi: v.avvisi.map((m) => `${m.avviso} (${m.conteggio})`) }; }),
  }));
}

/** Righe della tabella di sintesi (una per strato e parametro), condivise con la stampa. */
export function righeSintesi(S) {
  return S.strati.flatMap((s) => S.parametri.map((q, k) => [k ? "" : s.id, k ? "" : `${fmt(s.z_da_m)}–${fmt(s.z_a_m)}`, k ? "" : (s.natura || "—"), q.etichetta, ...celleSintesi(s.voci[q.id])]));
}


// N1 (secondo audit): gli avvisi che contengono il valore della lettura si raggruppano per tipo, con conteggio e campo dei valori;
// il valore puntuale resta nella tabella delle letture. Il numero totale di avvisi non cambia.
const NUMERICI = /(q_c,M\/pa = |\^0,5 = |M: α = |α_OC\/α_NC ≈ |N_k = )(−?\d+(?:,\d+)?) ?/;
const numero = (t) => Number(t.replace("−", "-").replace(",", "."));
const testoNum = (x) => String(Math.round(x * 100) / 100).replace(".", ",").replace("-", "−");
export function raggruppaAvvisi(elenco) {
  const tipi = new Map();
  for (const a of elenco) {
    const m = a.match(NUMERICI);
    const chiave = m ? a.replace(NUMERICI, (t, pre) => pre.replace(/ (=|≈) $/, " ")) : a;
    const t = tipi.get(chiave) ?? { conteggio: 0, valori: [] };
    t.conteggio++; if (m) t.valori.push(numero(m[2])); tipi.set(chiave, t);
  }
  return [...tipi].map(([chiave, t]) => {
    if (!t.valori.length) return { avviso: chiave, conteggio: t.conteggio };
    const lo = Math.min(...t.valori), hi = Math.max(...t.valori);
    return { avviso: `${chiave}, ${lo === hi ? "valore " + testoNum(lo) : `valori ${testoNum(lo)}–${testoNum(hi)}`}`, conteggio: t.conteggio };
  });
}

const media = (v) => v.reduce((t, x) => t + x, 0) / v.length;

/** Righe per lettura comuni a DP e CPTM: { z, strato, valida (valida e assegnata o scelta), valori: {id: v}, motivi: {id: m}, ingressi }. */
function righe(p) {
  if (p.tipo_prova === "CPTM") {
    const R = righeCptm(p), T = tensioniLetture(p).righe, C = cuCptmLetture(p).righe, S = cptmSabbieLetture(p).righe;
    return R.map((r, i) => ({ z: r.z_m, strato: r.strato,
      valida: r.stato === "valida" && (r.assegnazione_stato === "assegnata" || r.assegnazione_stato === "scelta"),
      valori: { dr: S[i].dr === null ? null : 100 * S[i].dr, phi: S[i].phi, cu: C[i].cu, m: S[i].M },
      motivi: { dr: S[i].motivoDr, phi: S[i].motivoPhi, cu: C[i].motivo, m: S[i].motivoM },
      avvisi: { dr: S[i].avvisoDr, phi: S[i].avvisoPhi, cu: C[i].avviso, m: S[i].avvisoM },
      ingressi: { qc: r.qc_kPa, sv: T[i].sigma_v0, se: T[i].sigma_v0_eff, via_M: S[i].via_M } }));
  }
  const A = assegnaLetture(p).righe, T = tensioniLetture(p).righe, N = n60eLetture(p).righe;
  const D = drLetture(p).righe, F = phiLetture(p).righe, U = cuLetture(p).righe, E = eLetture(p).righe, M = mLetture(p).righe;
  return p.letture.map((r, i) => ({ z: r.z_m, strato: A[i].strato,
    valida: r.stato === "valida" && (A[i].stato_assegnazione === "assegnata" || A[i].stato_assegnazione === "scelta"),
    valori: { dr: D[i].valore === null ? null : 100 * D[i].valore, phi: F[i].valore, cu: U[i].valore, e: E[i].valore, m: M[i].valore },
    motivi: { dr: D[i].motivo, phi: F[i].motivo, cu: U[i].motivo, e: E[i].motivo, m: M[i].motivo },
    avvisi: { dr: D[i].avviso, phi: F[i].avviso, cu: U[i].avviso, e: E[i].avviso, m: M[i].avviso },
    ingressi: { n60: N[i].valore, se: T[i].sigma_v0_eff } }));
}

/** Parametro dagli ingressi medi delle righe con valore (aggrega → correla); null se non calcolabile. */
function daIngressiMedi(p, id, s, R) {
  if (!R.length) return null;
  const m = (k) => media(R.map((r) => r.ingressi[k]));
  if (p.tipo_prova === "CPTM") {
    const qc = m("qc");
    if (id === "cu") return calcolaCuCptm(qc, m("sv"), s.N_k);
    if (id === "m" && R[0].ingressi.via_M === "coesivi") return calcolaM(s.alfa_M, qc);
    const qcE = qcElettrica(qc), se = m("se");
    if (id === "phi") return calcolaPhiCptm(qcE, se);
    const dr = calcolaDrCptm(qcE, se, Q_C[s.compressibilita], s.OCR);
    if (id === "dr") return 100 * dr;
    if (id === "m") return calcolaM(alfaSabbie(100 * dr, s.OCR === 1), qcE);
    return null;
  }
  const n60 = m("n60");
  if (id === "cu") return calcolaCu(n60);
  if (id === "e") return calcolaE(n60, s.caso_E);
  if (id === "m") return calcolaMdp(fDaPI(s.PI), n60);
  const se = m("se");
  if (id === "phi") return calcolaPhi(n60, se);
  if (id === "dr") { const cn = calcolaCN(se).valore; return cn === null ? null : 100 * calcolaDr(cn * n60, se).valore; }
  return null;
}

/** Sintesi completa: { parametri, strati: [{ id, z_da_m, z_a_m, natura, voci: { id: {...} } }], profili: [{ id, etichetta, punti }] }. */
export function sintesiParametri(p) {
  const parametri = p.tipo_prova === "CPTM" ? PARAMETRI_CPTM : PARAMETRI_DP;
  const R = righe(p);
  const strati = [...(p.strati ?? [])].sort((a, b) => a.z_da_m - b.z_da_m).map((s) => {
    const qui = R.filter((r) => r.valida && r.strato === s.id);
    const voci = Object.fromEntries(parametri.map(({ id }) => {
      const con = qui.filter((r) => r.valori[id] !== null && r.valori[id] !== undefined);
      const d = calcolaDescrittive(con.map((r) => r.valori[id]));
      const motivi = new Map();
      for (const r of qui) if (r.valori[id] === null || r.valori[id] === undefined) { const k = r.motivi[id] ?? "valore non calcolato"; motivi.set(k, (motivi.get(k) ?? 0) + 1); }
      const ag = con.length ? daIngressiMedi(p, id, s, con) : null;
      // avvisi delle letture con valore (audit del 15/12/2026, voce 1): testo e conteggio, a schermo e in stampa
      const avvisi = raggruppaAvvisi(con.flatMap((r) => String(r.avvisi?.[id] ?? "").split(" · ").filter(Boolean)));
      return [id, { n_letture: qui.length, n_validi: d.n, media: d.media, s: d.s, min: d.min, max: d.max,
        aggrega: ag, differenza: ag === null || d.media === null ? null : ag - d.media,
        motivi: [...motivi].map(([motivo, conteggio]) => ({ motivo, conteggio })), avvisi }];
    }));
    return { id: s.id, z_da_m: s.z_da_m, z_a_m: s.z_a_m, natura: s.natura ?? "", voci };
  });
  // profili interrotti dove manca il valore e tra strati diversi (null = interruzione della linea)
  const profili = parametri.map(({ id, etichetta }) => {
    const punti = []; let prec = null;
    for (const r of R) {
      const v = r.valori[id], ok = v !== null && v !== undefined;
      if (!ok) { if (punti.length && punti.at(-1) !== null) punti.push(null); prec = null; continue; }
      if (prec !== null && prec !== r.strato && punti.at(-1) !== null) punti.push(null);
      punti.push({ x: v, y: r.z }); prec = r.strato;
    }
    while (punti.at(-1) === null) punti.pop();
    return { id, etichetta: `${etichetta}`, punti };
  });
  return { parametri, strati, profili, quadro: p.tipo_prova === "CPTM" ? QUADRO_CPTM : QUADRO_DP };
}

// Ingressi dichiarati per strato (audit del 15/12/2026, voce 2): ciò che serve a un terzo per ricostruire i valori stampati.
const ORIGINE = { tarato_in_sito: "tarato in sito", da_letteratura: "da letteratura" };
const CASO_E = { con_fini: "sabbie con fini (k = 5)", pulite_NC: "sabbie pulite NC (k = 10)", pulite_OC: "sabbie pulite OC (k = 15)" };
const GEN = { fluviale: "fluviale-fluvioglaciale", lacustre: "lacustre-palustre", marino: "marino", eolico: "eolico" };
const val = (x) => (typeof x === "number" && Number.isFinite(x) ? String(Number(x.toPrecision(6))).replace(".", ",") : "—");
const txt = (x) => (typeof x === "string" && x.trim() ? x.trim() : "—");
export function ingressiDichiarati(p) {
  const st = [...(p.strati ?? [])].sort((a, b) => a.z_da_m - b.z_da_m);
  const t = ingressiBase(p, st);
  // v1.1 (A5): colonne aggiunte solo se almeno uno strato ha una scelta
  if (!st.some((s) => s.comportamento)) return t;
  return { intestazione: [...t.intestazione, "Comportamento", "Motivazione del comportamento"],
    righe: t.righe.map((r, i) => [...r, st[i].comportamento ? st[i].comportamento + (comportamentoDichiarato(st[i]) ? "" : " (non applicato: manca la motivazione)") : "automatico", st[i].comportamento ? txt(st[i].comportamento_motivazione) : "—"]) };
}
function ingressiBase(p, st) {
  if (p.tipo_prova === "CPTM") return {
    intestazione: ["Strato", "Natura", "Genesi", "Q_C", "OCR", "Curva α sabbie", "α coesivi", "Origine di α", "Motivazione di α", "N_k (N_k,max)", "Origine di N_k", "Motivazione di N_k"],
    righe: st.map((s) => [s.id, txt(s.natura), GEN[s.genesi] ?? "—",
      s.compressibilita ? `${s.compressibilita} (${Q_C[s.compressibilita].toFixed(2).replace(".", ",")})` : "—", val(s.OCR),
      coesivo(s) ? "— (via coesivi)" : typeof s.OCR === "number" ? (s.OCR === 1 ? "NC (OCR = 1)" : "OC (OCR > 1)") : "—",
      val(s.alfa_M), ORIGINE[s.alfa_M_origine] ?? "—", txt(s.alfa_M_motivazione),
      typeof s.N_k === "number" ? val(s.N_k) + (typeof s.N_k_max === "number" ? ` (${val(s.N_k_max)})` : "") : "—", ORIGINE[s.N_k_origine] ?? "—", txt(s.N_k_motivazione)]) };
  return {
    intestazione: ["Strato", "Natura", "Genesi", "PI (%)", "f usato (Fig. 6-9)", "Caso di E′"],
    righe: st.map((s) => { const f = fDaPI(s.PI); return [s.id, txt(s.natura), GEN[s.genesi] ?? "—", val(s.PI),
      typeof s.PI === "number" ? (f === null ? "fuori da 15–65" : f.toFixed(2).replace(".", ",")) : "—", CASO_E[s.caso_E] ?? "—"]; }) };
}

/** Asse z, strati e falda per i profili dei parametri (DP e CPTM). */
export function baseProfilo(p) {
  const base = datiProfiloCptm({ ...p, letture: p.tipo_prova === "CPTM" ? p.letture : [] });
  base.asseY.max = Math.max(base.asseY.max, Math.ceil(Math.max(1, ...(p.letture ?? []).map((r) => r.z_m ?? 0))));
  return base;
}

/** Sezione del rapporto con i parametri stimati: null se esclusa dall'utente (opz.parametri === false). */
export function sezioneParametri(p, opz, numero, dichiarazioni) {
  if (opz.parametri === false) return null;
  const S = sintesiParametri(p);
  const base = baseProfilo(p);
  return { base, colonna: datiColonna(p), titolo: `${numero}. ${TITOLO_SINTESI}`, parametri: true, avvertenza: AVVERTENZA_PARAMETRI, dichiarazioni, nota: NOTA_SINTESI,
    ingressi: ingressiDichiarati(p),
    tabella: { intestazione: INTESTAZIONE_SINTESI, righe: righeSintesi(S) }, sintesiStrati: { intestazione: INTESTAZIONE_SINTESI_BREVE, gruppi: tabellaSintesi(S) },
    profili: S.profili,
    quadro: { intestazione: INTESTAZIONE_QUADRO, righe: S.quadro.map((r) => [...r]) },
    conferma: "Esclusi da questa sezione i passaggi intermedi (N60,E, C_N, (N1)60,E, q_c,E)." };
}
