// Esportazione CSV dei risultati (v1.0.4, scheda approvata il 16/12/2026, voce 4). Funzioni pure; nulla si salva nel file della prova.
// Formato per Excel in italiano: separatore «;», virgola decimale, UTF-8 con BOM, righe terminate da CRLF.
// Prima riga: app, versione, prova e avvertenza; poi una riga vuota; nel CSV letture il blocco «Dato;Valore;Unità» dello strumento (v1.1) e un'altra
// riga vuota; poi la tabella con le unità nelle intestazioni.
// Celle vuote al posto dei «—»; il motivo e gli avvisi in una colonna «Motivo/Avvisi». Stessi decimali dell'interfaccia.
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
import { assegnaLetture } from "./strati.js";
import { tensioniLetture } from "../moduli/tensioni.js";
import { rpdLetture } from "../moduli/rpd.js";
import { nsptEqLetture } from "../moduli/nspteq.js";
import { n60eLetture } from "../moduli/n60e.js";
import { cnLetture } from "../moduli/cn.js";
import { n160eLetture } from "../moduli/n160e.js";
import { drLetture } from "../moduli/dr.js";
import { phiLetture, cuLetture, eLetture, mLetture } from "../moduli/km1990.js";
import { righeCptm, statisticheCptm } from "./cptm.js";
import { cuCptmLetture } from "../moduli/cu-cptm.js";
import { cptmSabbieLetture } from "../moduli/cptm-sabbie.js";
import { statisticheStrati, statisticheRpdStrati } from "./statistiche.js";
import { sintesiParametri } from "./sintesi.js";
import { VERSIONE_APP } from "./stampa.js";
import { calcolaBeta, SPT_RIFERIMENTO } from "../moduli/beta.js";
import { strumentoDiCalcolo } from "./classi.js";

export const BOM = "\uFEFF";
const SEP = ";", EOL = "\r\n";
const UNITA_CPTM = { kPa: "kPa", MPa: "MPa", "kg/cm2": "kg/cm²" };

/** Numero con c decimali e virgola; "" se assente. */
export const dec = (x, c) => (typeof x === "number" && Number.isFinite(x) ? (Math.abs(x) < 0.5 * 10 ** -c ? 0 : x).toFixed(c).replace(".", ",") : "");
const testoNum = (x) => (typeof x === "number" && Number.isFinite(x) ? String(x).replace(".", ",") : "");
/** Cella CSV: tra virgolette se contiene separatore, virgolette o a capo. */
// M1 dell'audit: un testo che inizia con =, +, - o @ (non numerico) è preceduto da «'» perché Excel non lo legga come formula.
export const cella = (v) => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s) && !/^-?\d+(,\d+)?$/.test(s)) s = "'" + s;
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const riga = (a) => a.map(cella).join(SEP);
// v1.1: la nota «comportamento dichiarato» semplice si omette se c'è la variante con «; correlazione per terreni …»
const unisci = (...m) => { const t = [...new Set(m.filter(Boolean).flatMap((x) => String(x).split(" · ")))];
  return t.filter((a) => !t.some((b) => b.startsWith(`${a}; correlazione`))).join(" · "); };

// v1.1: blocco «Dato; Valore; Unità» con i dati dello strumento, solo nel CSV letture.
export const INTESTAZIONE_STRUMENTO = ["Dato", "Valore", "Unità"];
const dato = (nome, v, unita = "") => [nome, typeof v === "number" ? testoNum(v) : v ?? "", unita];
function bloccoStrumento(p) {
  const s = p.strumento ?? {};
  if (p.tipo_prova === "CPTM") return [INTESTAZIONE_STRUMENTO,
    dato("Unità di q_c e f_s", UNITA_CPTM[s.unita]),
    dato("q_c già corretta per il peso delle aste interne", { si: "sì", no: "no", non_noto: "non noto" }[s.qc_corretta_aste_interne ?? "non_noto"]), dato("C_t dichiarato (non usato)", s.Ct)];
  const S = SPT_RIFERIMENTO;
  return [INTESTAZIONE_STRUMENTO,
    dato("Classe", s.classe), dato("Massa del maglio", s.m_maglio_kg, "kg"), dato("Altezza di caduta", s.h_caduta_m, "m"),
    dato("Area della punta", s.A_punta_m2, "m²"), dato("Passo dichiarato", s.passo_m, "m"),
    dato("Passo di calcolo", strumentoDiCalcolo(s)?.passo_m, "m"), dato("Massa delle aste per metro", s.m_aste_per_m_kg_m, "kg/m"),
    dato("Lunghezza di un'asta", s.lunghezza_aste_m, "m"), dato("Massa di incudine e guida", s.m_incudine_guida_kg, "kg"),
    dato("E_R", s.E_R_percento, "%"), dato("Origine di E_R", s.E_R_origine),
    dato("SPT di riferimento (AGI 1977, §8.1)", `${testoNum(S.m_kg)} kg; ${dec(S.h_m, 2)} m; Ø ${testoNum(S.diametro_m * 1000)} mm; δ ${dec(S.delta_m, 2)} m`)];
}

function documento(p, tipo, intestazione, righe, strumento = []) {
  const testa = `GeoHub-SoilSite ${VERSIONE_APP} – prova ${p.id || "senza identificativo"} – ${tipo} – valori stimati con avvertenza, vedi rapporto`;
  return [riga([testa]), "", ...(strumento.length ? [...strumento.map(riga), ""] : []), riga(intestazione), ...righe.map(riga)].join(EOL) + EOL;
}

const nomeStrato = (p, sid) => { const s = (p.strati ?? []).find((x) => x.id === sid); return s ? `${sid}${s.natura ? " – " + s.natura : ""}` : ""; };
function cellaStrato(p, a) {
  if (!a) return "";
  return ({ assegnata: nomeStrato(p, a.strato), scelta: `${nomeStrato(p, a.strato)} (scelta)`, a_cavallo: "a cavallo, senza scelta",
    esclusa: "esclusa", non_assegnata: "non assegnata" })[a.stato_assegnazione ?? a.assegnazione_stato] ?? "";
}

export const INTESTAZIONE_LETTURE_DP = ["z (m)", "Stato", "N (colpi)", "Strato", "σv0 (kPa)", "u0 (kPa)", "σ′v0 (kPa)", "R_pd (MPa)", "β", "n aste", "m′ (kg)", "e (mm)", "N_SPT,eq",
  "N60,E", "C_N", "(N1)60,E", "Dr (%)", "φ′ (°)", "c_u (kPa)", "E′ (MPa)", "M (MPa)", "Motivo/Avvisi"];
export const intestazioneLettureCptm = (p) => { const u = UNITA_CPTM[p.strumento?.unita] ?? "unità non dichiarata";
  return ["z (m)", "Stato", `q_c (${u})`, `f_s (${u})`, "R_f (%)", "Strato", "σv0 (kPa)", "σ′v0 (kPa)", "c_u (kPa)", "Dr (%)", "φ′ (°)", "M (MPa)", "Motivo/Avvisi"]; };

/** CSV per lettura (DP o CPTM). Va chiamato solo con dati senza errori bloccanti. */
export function csvLetture(p) {
  if (p.tipo_prova === "CPTM") {
    const R = righeCptm(p), C = cuCptmLetture(p).righe, S = cptmSabbieLetture(p).righe;
    const righe = p.letture.map((r, i) => {
      const x = R[i], c = C[i], s = S[i], valida = r.stato === "valida";
      return [dec(r.z_m, 2), r.stato, testoNum(r.qc), testoNum(r.fs), dec(x.rf, 1), cellaStrato(p, x), dec(c.sigma_v0, 1), dec(c.sigma_v0_eff, 1),
        dec(c.cu, 1), dec(s.dr === null ? null : 100 * s.dr, 1), dec(s.phi, 1), dec(s.M, 1),
        valida ? unisci(x.motivo, c.cu === null ? c.motivo : c.avviso, s.avviso) : ""];
    });
    return documento(p, "letture CPTM", intestazioneLettureCptm(p), righe, bloccoStrumento(p));
  }
  const A = assegnaLetture(p).righe, T = tensioniLetture(p).righe, RP = rpdLetture(p).righe, NS = nsptEqLetture(p).righe;
  const N6 = n60eLetture(p).righe, CN = cnLetture(p).righe, N1 = n160eLetture(p).righe, D = drLetture(p).righe;
  const B = calcolaBeta(strumentoDiCalcolo(p.strumento));
  const F = phiLetture(p).righe, U = cuLetture(p).righe, E = eLetture(p).righe, M = mLetture(p).righe;
  const righe = p.letture.map((r, i) => {
    const valida = r.stato === "valida";
    // C3 dell'audit: per ogni grandezza vuota il motivo con il nome della grandezza, altrimenti l'avviso
    const voce = (nome, x, nullo) => (nullo ? (x?.motivo ? `${nome}: ${x.motivo}` : null) : x?.avviso ?? null);
    const motivi = valida ? unisci(voce("R_pd", RP[i], RP[i].codice !== "calcolata"), voce("N_SPT,eq", NS[i], NS[i].valore === null),
      voce("(N1)60,E", N1[i], N1[i].valore === null), voce("Dr", D[i], D[i].valore === null), voce("φ′", F[i], F[i].valore === null),
      voce("c_u", U[i], U[i].valore === null), voce("E′", E[i], E[i].valore === null), voce("M", M[i], M[i].valore === null)) : "";
    return [dec(r.z_m, 2), r.stato, valida && typeof r.N === "number" ? String(r.N) : "", cellaStrato(p, A[i]),
      dec(T[i].sigma_v0, 1), dec(T[i].u0, 1), dec(T[i].sigma_v0_eff, 1), RP[i].codice === "calcolata" ? dec(RP[i].qd / 1e6, 2) : "",
      valida && B.ok ? dec(B.beta, 4) : "", RP[i].codice === "calcolata" ? String(RP[i].n_aste) : "",
      RP[i].codice === "calcolata" ? dec(RP[i].mPrime, 1) : "", RP[i].codice === "calcolata" ? dec(RP[i].e * 1000, 2) : "",
      dec(NS[i].valore, 1), dec(N6[i].valore, 1), valida ? dec(CN[i].valore, 3) : "", dec(N1[i].valore, 1),
      dec(D[i].valore === null ? null : 100 * D[i].valore, 1), dec(F[i].valore, 1), dec(U[i].valore, 1), dec(E[i].valore, 1), dec(M[i].valore, 1), motivi];
  });
  // M2 dell'audit: con rivestimento dichiarato la colonna è Np e segue Nr (dati grezzi)
  if (p.strumento?.rivestimento_usato === true) {
    const intest = [...INTESTAZIONE_LETTURE_DP]; intest.splice(2, 1, "Np (colpi punta)", "Nr (colpi rivestimento)");
    return documento(p, "letture DP", intest, righe.map((c, i) => { const r = p.letture[i], x = [...c];
      x.splice(3, 0, r.stato === "valida" && typeof r.Nr === "number" ? String(r.Nr) : ""); return x; }), bloccoStrumento(p));
  }
  return documento(p, "letture DP", INTESTAZIONE_LETTURE_DP, righe, bloccoStrumento(p));
}

// C1 dell'audit: due colonne numeriche (niente «3/5», che Excel legge come data); «Letture» = letture valide assegnate allo strato.
export const INTESTAZIONE_STRATI = ["Strato", "Da (m)", "A (m)", "Natura", "Grandezza", "Validi", "Letture", "Media", "s", "Min", "Max", "Mediana",
  "Aggrega → correla", "Differenza", "Motivi dei «—»", "Avvisi (letture)"];

/** CSV per strato: N (o q_c, f_s, R_f), R_pd per la DP, poi ogni parametro stimato con i due percorsi. */
export function csvStrati(p) {
  const perStrato = new Map(), metti = (id, ...rr) => { if (!perStrato.has(id)) perStrato.set(id, []); perStrato.get(id).push(...rr); };
  const testa = (s) => [s.id, dec(s.z_da_m, 2), dec(s.z_a_m, 2), s.natura ?? ""];
  const descr = (s, nome, d, c, letture) => [...testa(s), nome, String(d.n), String(letture), dec(d.media, c), d.n === 1 ? "" : dec(d.s, c), dec(d.min, c), dec(d.max, c), dec(d.mediana, c), "", "", "", ""];
  if (p.tipo_prova === "CPTM") {
    // B1 dell'audit: come l'interfaccia e il rapporto, q_c e f_s in kPa con 1 decimale e R_f con 2, qualunque sia l'unità di inserimento
    for (const s of statisticheCptm(p)) metti(s.id, descr(s, "q_c (kPa)", s.qc, 1, s.qc.n), descr(s, "f_s (kPa)", s.fs, 1, s.qc.n), descr(s, "R_f (%)", s.rf, 2, s.qc.n));
  } else {
    const R = statisticheRpdStrati(p).strati;
    for (const s of statisticheStrati(p).strati) { metti(s.id, descr(s, "N (colpi)", s, 1, s.n)); const r = R.find((x) => x.id === s.id); if (r) metti(s.id, descr(r, "R_pd (MPa)", r, 2, s.n)); }
  }
  const S = sintesiParametri(p);
  for (const s of S.strati) for (const par of S.parametri) {
    const v = s.voci[par.id];
    metti(s.id, [...testa(s), par.etichetta, String(v.n_validi), String(v.n_letture), dec(v.media, 1), v.n_validi === 1 ? "" : dec(v.s, 1), dec(v.min, 1), dec(v.max, 1), "",
      dec(v.aggrega, 1), dec(v.differenza, 1), v.motivi.map((m) => `${m.motivo} (${m.conteggio})`).join("; "), v.avvisi.map((m) => `${m.avviso} (${m.conteggio})`).join("; ")]);
  }
  const out = [...(p.strati ?? [])].sort((a, b) => a.z_da_m - b.z_da_m).flatMap((s) => perStrato.get(s.id) ?? []);
  return documento(p, "strati", INTESTAZIONE_STRATI, out);
}

/** Nome del file: «<prova>_<tipo>_SoilSite-<versione>.csv» con soli caratteri sicuri. */
export const nomeCsv = (p, tipo) => `${(p.id || "prova").replace(/[^\p{L}\p{N}_-]+/gu, "_")}_${tipo}_SoilSite-${VERSIONE_APP}.csv`;
