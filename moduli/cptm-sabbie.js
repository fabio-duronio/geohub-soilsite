// GeoHub-SoilSite — Dr, φ′ e M da CPT a punta meccanica (CPTM). STATO: calcolabile con avvertenza (v1.0.4): interfaccia, test e rapporto.
// Scheda SoilSite 1.0 approvata il 15/12/2026 (A1–A5, con le correzioni di pari data).
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// Fonte: Kulhawy F.H., Mayne P.W. (1990), Manual on Estimating Soil Properties for Foundation Design, EPRI EL-6800:
//   p. 1-7: pa = 101,3 kPa;
//   A1 – App. B, Fig. B-5, p. B-5: (q_c/pa)_E = 0,47·(q_c/pa)_M^1,19 (n = 75, r² = 0,965; coni Delft, Begemann, Gouda;
//        sabbie e argille/limi in un'unica regressione). Conversione empirica prescritta dalla fonte per passare dal cono
//        meccanico all'elettrico; usata SOLO per Dr, φ′ e M delle sabbie. c_u (eq. 4-61) e M dei coesivi (eq. 6-14) restano su q_c meccanica;
//   A2 – eq. 2-21c, p. 2-33: Dr² = (q_c/pa) / [305·Q_C·OCR^0,18·(σ′v0/pa)^0,5], Q_C = 1,09 bassa, 1,00 media, 0,91 alta
//        compressibilità (descrizioni a p. 2-30); relazione per sabbie non invecchiate (pp. 2-33 e 2-34);
//   A3 – Fig. 4-17, p. 4-19: φ′_tc = 17,6 + 11,0·log[(q_c/pa)/(σ′v0/pa)^0,5] (n = 633, r² = 0,640, S.D. = 2,8°);
//   A4 – eq. 5-29, p. 5-20: M = α·q_c; Fig. 5-16, p. 5-21: log α = 1,09 − 0,0075·Dr (NC), log α = 1,78 − 0,0122·Dr (OC), Dr in %;
//        scelta discreta della curva: NC se OCR = 1, OC se OCR > 1 (avviso per 1 < OCR ≤ 1,5, salto di α tra le curve);
//   A5 – eq. 6-14, p. 6-9: M = α·q_c per terreni coesivi, α dichiarato per strato (valori 0,4–8, la maggior parte 1–3,
//        da coni meccanici ed elettrici misti); q_c meccanica, nessuna conversione.
// Le correlazioni di camera di calibrazione sono tarate su coni elettrici (App. H). Avvisi non bloccanti: valore calcolato.
// Nulla si salva né si stampa d'ufficio; sono dati dello strato solo compressibilita, OCR, alfa_M, alfa_M_origine, alfa_M_motivazione.
import { righeCptm } from "../modello/cptm.js";
import { tensioniLetture } from "./tensioni.js";
import { riconosciNatura } from "../modello/retini.js";
import { comportamento, comportamentoDichiarato, motivoComportamento, notaDichiarato, haTorba } from "../modello/comportamento.js";

export const PA = 101.3; // kPa, p. 1-7
export const Q_C = Object.freeze({ bassa: 1.09, media: 1.0, alta: 0.91 }); // p. 2-33
export const COMPRESSIBILITA = Object.freeze(["bassa", "media", "alta"]);
export const ETICHETTE_COMPRESSIBILITA = Object.freeze({
  bassa: "bassa (Q_C = 1,09) – sabbie quarzose con pochi o nessun fine",
  media: "media (Q_C = 1,00) – quarzo con feldspati, qualche percento di fini",
  alta: "alta (Q_C = 0,91) – più fini, mica e altri minerali compressibili" }); // p. 2-30
export const ORIGINI_ALFA = Object.freeze(["tarato_in_sito", "da_letteratura"]);
export const ETICHETTE_ORIGINE_ALFA = Object.freeze({ tarato_in_sito: "tarato in sito", da_letteratura: "da letteratura" });
export const CAMPO_B5 = Object.freeze({ min: 5, max: 300 });   // q_c,M/pa: campo dei 75 dati della Fig. B-5, letto a vista (la retta si estende oltre); audit del 15/12/2026
export const CAMPO_417 = Object.freeze({ min: 20, max: 600 }); // ascissa dei dati della Fig. 4-17 (letta a vista)
export const ALFA_COESIVI = Object.freeze({ min: 1, max: 3 }); // p. 6-9, «la maggior parte dei valori»
export const OCR_SALTO = 1.5;
const COESIVE = ["L", "A", "T"];

/** A1: q_c elettrica equivalente (kPa) da q_c meccanica (kPa). */
export const qcElettrica = (qcM) => PA * 0.47 * (qcM / PA) ** 1.19;
/** Resistenza normalizzata (q_c/pa)/(σ′v0/pa)^0,5. */
export const qcNormalizzata = (qc, s) => (qc / PA) / Math.sqrt(s / PA);
/** A2: Dr (rapporto, non %) da q_c elettrica (kPa), σ′v0 (kPa), Q_C, OCR. */
export const calcolaDrCptm = (qcE, s, qC, ocr) => Math.sqrt(qcNormalizzata(qcE, s) / (305 * qC * ocr ** 0.18));
/** A3: φ′ (°) da q_c elettrica (kPa) e σ′v0 (kPa). */
export const calcolaPhiCptm = (qcE, s) => 17.6 + 11.0 * Math.log10(qcNormalizzata(qcE, s));
/** A4: α delle sabbie dalla Fig. 5-16 con Dr in %; nc = true per la curva NC. */
export const alfaSabbie = (drPerc, nc) => 10 ** (nc ? 1.09 - 0.0075 * drPerc : 1.78 - 0.0122 * drPerc);
/** M in MPa da α e q_c in kPa (eq. 5-29 ed eq. 6-14). */
export const calcolaM = (alfa, qc) => alfa * qc / 1000;

const v = (x) => String(Math.round(x * 100) / 100).replace(".", ",");
export const AVVISO_B5 = (r) => `q_c,M/pa = ${v(r)} fuori da 5–300, campo dei dati della Fig. B-5: conversione meccanico → elettrico estrapolata (Kulhawy & Mayne 1990, Fig. B-5)`;
export const AVVISO_DR_LIMITE = "Dr oltre il 100 %: oltre il limite fisico, valore di sola diagnostica";
export const AVVISO_COESIVO = "Dr, φ′: strato con limo, argilla o torba; correlazioni per sabbie (Kulhawy & Mayne 1990, pp. 2-30 e 4-19)";
export const AVVISO_417 = (r) => `φ′: (q_c/pa)/(σ′v0/pa)^0,5 = ${v(r)} fuori da 20–600, campo dei dati della Fig. 4-17`;
export const AVVISO_OCR_SALTO = "M: 1 < OCR ≤ 1,5, curva OC per scelta discreta; α salta tra le curve NC e OC della Fig. 5-16 (Kulhawy & Mayne 1990, p. 5-21)";
/** Avviso di A4 con il rapporto α_OC/α_NC al Dr della lettura (voce 10 dell'audit). */
export const avvisoOcrSalto = (drPerc) => `${AVVISO_OCR_SALTO}: α_OC/α_NC ≈ ${v(alfaSabbie(drPerc, false) / alfaSabbie(drPerc, true))} a questo Dr`;
export const AVVISO_SENZA_SABBIA = "Dr, φ′, M: strato senza sabbia (ghiaia o blocchi); correlazioni tarate su sabbie fini e medie in camera di calibrazione (Kulhawy & Mayne 1990, pp. 2-29 e 2-30)";
export const AVVISO_NATURA_IGNOTA = "Dr, φ′: natura dello strato non riconosciuta; correlazioni per sabbie applicate senza verifica del litotipo";
export const MOTIVO_M_DR_OLTRE = "Dr oltre il 100 %: fuori dall'asse della Fig. 5-16, α non estrapolato";
export const MOTIVO_SV_ZERO = "σ′v0 = 0 (piano campagna): correlazione non definita";
export const avvisoAlfa = (a) => `M: α = ${String(a).replace(".", ",")} fuori da 1–3, intervallo della maggior parte dei valori (Kulhawy & Mayne 1990, p. 6-9)`;

export const DICHIARAZIONE_CPTM_SABBIE =
  "Dr, φ′ e M da CPT a punta meccanica con Kulhawy & Mayne (1990), EPRI EL-6800, pa = 101,3 kPa. " +
  "Per Dr, φ′ e M delle sabbie q_c meccanica è convertita in q_c elettrica equivalente con (q_c/pa)_E = 0,47·(q_c/pa)_M^1,19 (App. B, Fig. B-5, p. B-5), " +
  "perché queste correlazioni sono tarate su coni elettrici in camera di calibrazione; c_u e M dei terreni coesivi restano su q_c meccanica. " +
  "Dr² = (q_c,E/pa)/[305·Q_C·OCR^0,18·(σ′v0/pa)^0,5] (eq. 2-21c, p. 2-33), per sabbie non invecchiate; Q_C e OCR dichiarati per strato. " +
  "φ′ = 17,6 + 11,0·log[(q_c,E/pa)/(σ′v0/pa)^0,5] (Fig. 4-17, p. 4-19), angolo da compressione triassiale, dev. st. 2,8°. " +
  "M delle sabbie = α·q_c,E (eq. 5-29, p. 5-20) con log α = 1,09 − 0,0075·Dr per OCR = 1 e 1,78 − 0,0122·Dr per OCR > 1 (Fig. 5-16, p. 5-21): scelta discreta della curva. " +
  "Dr in ingresso alla Fig. 5-16 è a sua volta stimato con l'eq. 2-21c: correlazioni in catena, con incertezze che si sommano; con Dr oltre il 100 % M non si calcola. " +
  "La relazione di Dr vale sotto il limite di possibile frantumazione dei granuli indicato nelle Fig. 2-25 e 2-26 (pp. 2-30 e 2-31); l'app non lo verifica. " +
  "Le correlazioni sono tarate su sabbie fini e medie: per ghiaie, blocchi e nature non riconosciute compare un avviso. " +
  "M dei terreni coesivi = α·q_c (eq. 6-14, p. 6-9) con α dichiarato per strato; i valori di α in letteratura vengono da coni meccanici ed elettrici misti. " +
  "Valori stimati da correlazione, non misurati; nessun valore caratteristico.";

const num = (x) => typeof x === "number" && Number.isFinite(x);
const unisci = (a) => [...new Set(a.filter(Boolean))].join(" · ") || null;
const MOTIVI_ASS = { a_cavallo: "lettura a cavallo di un limite, senza scelta", esclusa: "lettura esclusa", non_assegnata: "lettura non assegnata a uno strato" };
export const componenti = (s) => riconosciNatura(s?.natura).componenti;
// v1.1 (A5): comportamento in uso (dichiarato con motivazione, altrimenti dalla natura), modello/comportamento.js
// v1.1: avvisi propri di M con comportamento dichiarato sabbioso
export const AVVISO_M_TORBA = "M: strato con torba; M calcolato per la via delle sabbie (comportamento dichiarato)";
export const AVVISO_M_NATURA_IGNOTA = "M: natura dello strato non riconosciuta; applicabilità non verificabile (correlazioni tarate su sabbie fini e medie)";
export const coesivo = (s) => comportamento(s) === "coesivo";
export const sabbioso = (s) => comportamento(s) === "sabbioso";

/** Q_C e OCR dello strato utilizzabili? null se sì, altrimenti il motivo. */
export function motivoQcOcr(s) {
  if (!COMPRESSIBILITA.includes(s.compressibilita)) return `compressibilità (Q_C) non scelta per lo strato ${s.id}`;
  if (!num(s.OCR) || s.OCR < 1) return `OCR non dichiarato per lo strato ${s.id}`;
  return null;
}
/** α dei coesivi utilizzabile? null se sì, altrimenti il motivo. */
export function motivoAlfa(s) {
  if (!num(s.alfa_M) || s.alfa_M <= 0) return `α di M non dichiarato per lo strato ${s.id}`;
  if (!ORIGINI_ALFA.includes(s.alfa_M_origine) || typeof s.alfa_M_motivazione !== "string" || !s.alfa_M_motivazione.trim())
    return `origine e motivazione di α da inserire (strato ${s.id})`;
  return null;
}

/** Per lettura: q_c,E, Dr (rapporto), φ′ (°), α, M (MPa) con motivi dei «—» e avvisi (uniti in `avviso`, separati per parametro). */
export function cptmSabbieLetture(p) {
  const R = righeCptm(p), T = tensioniLetture(p).righe;
  return { righe: R.map((r, i) => {
    const out = { qcE: null, dr: null, phi: null, alfa: null, M: null, via_M: null, motivoDr: null, motivoPhi: null, motivoM: null,
      avviso: null, avvisoDr: null, avvisoPhi: null, avvisoM: null, curva: null, strato: null };
    const no = (m) => ({ ...out, motivoDr: m, motivoPhi: m, motivoM: m });
    if (r.stato !== "valida") return no(`lettura ${r.stato}: nessun valore`);
    if (r.qc_kPa === null) return no("q_c da inserire");
    if (r.qc_kPa <= 0) return no("q_c nulla");
    if (!(r.assegnazione_stato === "assegnata" || r.assegnazione_stato === "scelta")) return no(MOTIVI_ASS[r.assegnazione_stato] ?? MOTIVI_ASS.non_assegnata);
    const s = (p.strati ?? []).find((x) => x.id === r.strato);
    const sv = T[i].sigma_v0_eff;
    const o = { ...out, strato: s.id };
    const aDr = [], aPhi = [], aM = [];
    const fine = () => ({ ...o, avvisoDr: unisci(aDr), avvisoPhi: unisci(aPhi), avvisoM: unisci(aM), avviso: unisci([...aDr, ...aPhi, ...aM]) });
    // A5: coesivi su q_c meccanica, nessuna conversione
    const mC = motivoComportamento(s), nota = notaDichiarato(s, "coesivo");
    if (mC) o.motivoM = mC;
    else if (coesivo(s)) {
      o.via_M = "coesivi";
      if (nota) aM.push(nota);
      const mA = motivoAlfa(s);
      if (mA) o.motivoM = mA;
      else { o.alfa = s.alfa_M; o.M = calcolaM(s.alfa_M, r.qc_kPa); if (s.alfa_M < ALFA_COESIVI.min || s.alfa_M > ALFA_COESIVI.max) aM.push(avvisoAlfa(s.alfa_M)); }
    }
    if (sv === null || sv <= 0) {
      const m = sv === 0 ? MOTIVO_SV_ZERO : `σ′v0 non calcolata: ${T[i].motivo ?? "falda non dichiarata"}`;
      o.motivoDr = m; o.motivoPhi = m; if (!o.via_M && !mC) o.motivoM = m;
      return fine();
    }
    // A1: conversione solo per Dr, φ′ e M delle sabbie
    const qcE = qcElettrica(r.qc_kPa); o.qcE = qcE;
    const rM = r.qc_kPa / PA; if (rM < CAMPO_B5.min || rM > CAMPO_B5.max) { const a = AVVISO_B5(rM); aDr.push(a); aPhi.push(a); }
    const comp = componenti(s);
    // v1.1 (A5): con comportamento dichiarato la nota sostituisce l'avviso coesivo; torba, senza sabbia e natura ignota restano
    const dich = notaDichiarato(s, "sabbioso");
    const soloGrossi = comp.length > 0 && !comp.some((c) => c === "S" || COESIVE.includes(c)); // ghiaia o blocchi
    const lit = [dich, haTorba(s) || (!dich && coesivo(s)) ? AVVISO_COESIVO : null,
      !comp.length ? AVVISO_NATURA_IGNOTA : soloGrossi ? AVVISO_SENZA_SABBIA : null].filter(Boolean);
    aDr.push(...lit); aPhi.push(...lit);
    const qn = qcNormalizzata(qcE, sv);
    o.phi = calcolaPhiCptm(qcE, sv);
    if (qn < CAMPO_417.min || qn > CAMPO_417.max) aPhi.push(AVVISO_417(qn));
    const mQ = motivoQcOcr(s);
    if (mQ) o.motivoDr = mQ;
    else { o.dr = calcolaDrCptm(qcE, sv, Q_C[s.compressibilita], s.OCR); if (o.dr > 1) aDr.push(AVVISO_DR_LIMITE); }
    if (!o.via_M && !mC) {
      if (!sabbioso(s)) o.motivoM = "natura dello strato non riconosciuta: via di M (sabbie o coesivi) non determinabile";
      else if (o.dr === null) o.motivoM = `M: ${mQ}`;
      else if (o.dr > 1) o.motivoM = MOTIVO_M_DR_OLTRE;
      else {
        o.via_M = "sabbie"; const nc = s.OCR === 1; o.curva = nc ? "NC" : "OC";
        o.alfa = alfaSabbie(100 * o.dr, nc); o.M = calcolaM(o.alfa, qcE);
        if (dich) aM.push(dich);
        if (haTorba(s)) aM.push(AVVISO_M_TORBA);
        if (soloGrossi) aM.push(AVVISO_SENZA_SABBIA);
        else if (!comp.length) aM.push(AVVISO_M_NATURA_IGNOTA);
        if (s.OCR > 1 && s.OCR <= OCR_SALTO) aM.push(avvisoOcrSalto(100 * o.dr));
      }
    }
    return fine();
  }) };
}

/** Copia Q_C, OCR e genesi dallo strato `id` allo strato successivo per profondità; restituisce l'id aggiornato o null. */
export function copiaNelSuccessivo(p, id, chiavi = ["compressibilita", "OCR", "genesi"]) {
  const st = [...(p.strati ?? [])].sort((a, b) => a.z_da_m - b.z_da_m), k = st.findIndex((s) => s.id === id);
  if (k < 0 || k === st.length - 1) return null;
  const src = st[k], dst = st[k + 1];
  for (const c of chiavi) { if (src[c] === undefined || src[c] === null) delete dst[c]; else dst[c] = src[c]; }
  return dst.id;
}
