// Stampa A4 della prova CPTM (v0.5.0, specifica 12/12/2026). Funzione pura: prepara testi e tabelle; nulla si salva.
// Ordine: identificazione, strumento, strati e falda, dichiarazione, profilo, statistiche, letture, avvisi e dicitura.
// Dalla v0.5.2 le letture riportano le tensioni verticali σv0, u0, σ′v0 (come la DP); c_u e N_k non si stampano nelle letture (c_u è nella sezione dei parametri). Nessuna voce DP.
import { validaCptm, righeCptm, avvisiCptm, statisticheCptm, datiProfiloCptm, DICHIARAZIONE_CPTM } from "./cptm.js";
import { datiColonna, DICHIARAZIONE_RETINI } from "./colonna.js";
import { fmt } from "./strati.js";
import { DICITURA, VERSIONE_APP, VERSIONE_CATALOGO } from "./stampa.js";
import { tensioniLetture } from "../moduli/tensioni.js";
import { sezioneParametri } from "./sintesi.js";
import { sezioneDifferenze } from "./differenze.js";
import { DICHIARAZIONE_CU_CPTM } from "../moduli/cu-cptm.js";
import { DICHIARAZIONE_CPTM_SABBIE } from "../moduli/cptm-sabbie.js";

export const TITOLO_CPTM = "GeoHub-SoilSite – Prova penetrometrica statica con punta meccanica (CPTM)";
const NF = "non fornito";
const num = (x) => typeof x === "number" && Number.isFinite(x);
const testo = (s) => (typeof s === "string" && s.trim() ? s.trim() : NF);
const valore = (x) => (num(x) ? String(Number(x.toPrecision(6))).replace(".", ",") : NF);
const f1 = (x) => (x === null || x === undefined ? "—" : x.toFixed(1).replace(".", ","));
const f2 = (x) => (x === null || x === undefined ? "—" : x.toFixed(2).replace(".", ","));
const TIPI = { con_manicotto: "con manicotto d'attrito", senza_manicotto: "senza manicotto d'attrito" };
const ASTE = { si: "sì", no: "no", non_noto: "non noto" };

export function datiStampaCptm(p, opz = {}) {
  const dataStampa = opz.dataStampa ?? new Date().toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric" });
  const intestazione = { titolo: TITOLO_CPTM, cantiere: testo(p.cantiere), id: testo(p.id) };
  const piede = `GeoHub-SoilSite ${VERSIONE_APP} · catalogo ${VERSIONE_CATALOGO} · stampato il ${dataStampa}`;
  const esito = (bloccata, sezioni = []) => ({ titolo: TITOLO_CPTM, intestazione, piede, bloccata, sezioni });
  if (validaCptm(p).length) return esito("Stampa non disponibile: i dati hanno errori (vedi Controlli).");
  if (!(p.letture ?? []).length) return esito("Stampa non disponibile: nessuna lettura inserita.");

  const par = sezioneParametri(p, opz, 9, [DICHIARAZIONE_CU_CPTM, DICHIARAZIONE_CPTM_SABBIE]); // v1.0.4: inclusa per impostazione, esclusa solo con opz.parametri === false
  if (par?.bloccata) return esito(par.bloccata);
  const s = p.strumento, ten = tensioniLetture(p), R = righeCptm(p), S = statisticheCptm(p), prof = datiProfiloCptm(p), colonna = datiColonna(p), av = avvisiCptm(p);
  const id = [["Cantiere", testo(p.cantiere)], ["Identificativo prova", testo(p.id)], ["Data della prova", testo(p.data_prova)],
    ["Data di stampa", dataStampa], ["Versione dell'app", VERSIONE_APP], ["Versione del catalogo", VERSIONE_CATALOGO]];
  if (typeof opz.allegato === "string" && opz.allegato.trim()) id.push(["Allegato n.", opz.allegato.trim()]);
  const strumento = [["Tipo di punta", TIPI[s.tipo_punta] ?? NF], ["Passo nominale (m)", valore(s.passo_nominale_m)],
    ["Unità dei dati inseriti", s.unita === "kg/cm2" ? "kg/cm²" : s.unita],
    ["q_c corretta per il peso delle aste interne", ASTE[s.qc_corretta_aste_interne ?? "non_noto"]], ["C_t dichiarato (non usato nei calcoli)", valore(s.Ct)]];
  const strati = [...(p.strati ?? [])].sort((a, b) => a.z_da_m - b.z_da_m).map((x) =>
    [x.id, fmt(x.z_da_m), fmt(x.z_a_m), testo(x.natura), valore(x.gamma_kN_m3), valore(x.gamma_sat_kN_m3)]);
  const q = p.falda?.quota_m;
  const nomeStrato = (sid) => { const x = (p.strati ?? []).find((y) => y.id === sid); return x ? `${sid}${x.natura ? " – " + x.natura : ""}` : sid; };
  const cella = (r) => ({ assegnata: nomeStrato(r.strato), scelta: `${nomeStrato(r.strato)} (scelta)`, a_cavallo: "a cavallo, senza scelta",
    esclusa: "esclusa", non_assegnata: "non assegnata" })[r.assegnazione_stato] ?? "—";
  const riga = (x) => [x.id, `${fmt(x.z_da_m)}–${fmt(x.z_a_m)}`, x.natura || "—", `${x.qc.n}/${x.fs.n}/${x.rf.n}`,
    ...["qc", "fs", "rf"].flatMap((g) => { const f = g === "rf" ? f2 : f1; return [f(x[g].media), f(x[g].mediana), x[g].n === 1 ? "non definita" : f(x[g].s), f(x[g].min), f(x[g].max)]; })];
  const stat = { titolo: "6. Statistiche per strato (q_c e f_s in kPa, R_f in %)",
    tabella: { intestazione: ["Strato", "Intervallo (m)", "Natura", "n (q_c/f_s/R_f)",
      ...["q_c", "f_s", "R_f"].flatMap((g) => [`${g} media`, `${g} mediana`, `${g} s`, `${g} min`, `${g} max`])], righe: S.map(riga) },
    descrizione: "Entrano solo le letture valide assegnate a uno strato (automaticamente o per scelta). Media aritmetica; mediana (con n pari, " +
      "media dei due valori centrali); s = deviazione standard campionaria (divisore n − 1). La media di R_f è la media dei valori di riga, non il rapporto delle medie. Nessun valore caratteristico." };
  const letture = { intestazione: ["z (m)", "Stato", "q_c (kPa)", "f_s (kPa)", "R_f (%) – rapporto di attrito meccanico", "Strato", "σv0 (kPa)", "u0 (kPa)", "σ′v0 (kPa)"],
    righe: R.map((r, i) => [fmt(r.z_m), r.stato, f1(r.qc_kPa), f1(r.fs_kPa), r.rf === null ? "—" : f1(r.rf), cella(r),
      f1(ten.righe[i].sigma_v0), f1(ten.righe[i].u0), f1(ten.righe[i].sigma_v0_eff)]) };
  const avvisi = [...av, ...colonna.avvisi, ...ten.avvisi];
  const note = [...(p.note?.trim() ? [`Prova: ${p.note.trim()}`] : []), ...(s.note?.trim() ? [`Strumento: ${s.note.trim()}`] : [])];
  return esito(null, [
    { titolo: "1. Identificazione", righe: id },
    { titolo: "2. Strumento e dichiarazioni dell'operatore", righe: strumento },
    { titolo: "3. Strati e falda", tabella: { intestazione: ["Strato", "Da (m)", "A (m)", "Natura", "γ (kN/m³)", "γsat (kN/m³)"], righe: strati },
      falda: num(q) ? `${fmt(q)} m dal piano campagna` : p.falda?.non_rilevata === true ? "non rilevata entro la profondità della prova" : "non dichiarata" },
    { titolo: "4. Dichiarazione sulla punta meccanica", testo: DICHIARAZIONE_CPTM },
    { titolo: "5. Profilo q_c, f_s e R_f", profilo: prof, cptm: true, colonna, dichiarazioneRetini: DICHIARAZIONE_RETINI,
      descrizione: "Un punto per ogni lettura valida, alla quota z della riga; R_f è il rapporto di attrito meccanico f_s / q_c × 100." },
    stat,
    { titolo: "7. Letture", tabella: letture, descrizione: "q_c e f_s sono convertite in kPa dall'unità dichiarata; R_f è calcolata solo con q_c > 0 e f_s inserita. " + ten.dichiarazioni.join(" ") },
    { titolo: "8. Avvisi, note e dicitura", avvisi, note, dicitura: DICITURA },
    ...(par ? [par] : []),
    sezioneDifferenze(p, par ? 10 : 9), // v1.0.4, voce 3
  ]);
}
