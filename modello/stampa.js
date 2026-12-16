// Stampa A4 del rapporto di prova (specifica approvata il 02/12/2026, claude/soilsite-stampa-specifica.md).
// Funzione pura: prepara testi e tabelle; nessuna interfaccia, nulla si salva.
// Ordine delle sezioni approvato: identificazione, strumento, strati e falda, profilo N, statistiche, letture, avvisi.
// v1.0.4 (scheda approvata il 16/12/2026): R_pd (calcolabile con avvertenza) per lettura e per strato, β nello Strumento e N_SPT,eq
// nelle letture (Pasqualini 1983, SPT di riferimento AGI 1977), parametri stimati inclusi per impostazione, «Differenze attese» in fondo.
import { valida } from "./prova.js";
import { datiStampaCptm } from "./stampa-cptm.js";
import { assegnaLetture, fmt, DICHIARAZIONE_RIFIUTO } from "./strati.js";
import { statisticheStrati } from "./statistiche.js";
import { datiProfilo } from "./profilo.js";
import { datiColonna, DICHIARAZIONE_RETINI } from "./colonna.js";
import { avvisiClasse, avvisiCampoNormale } from "./classi.js";
import { tensioniLetture, DICHIARAZIONE_TENSIONI } from "../moduli/tensioni.js";
import { sezioneParametri } from "./sintesi.js";
import { DICHIARAZIONE_BOZZE } from "../moduli/bozze.js";
import { statisticheRpdStrati } from "./statistiche.js";
import { rpdLetture, AVVERTENZA as AVVERTENZA_RPD, DICHIARAZIONI as DICHIARAZIONI_RPD } from "../moduli/rpd.js";
import { nsptEqLetture } from "../moduli/nspteq.js";
import { DICITURA_BETA } from "../moduli/beta.js";
import { sezioneDifferenze } from "./differenze.js";

export const TITOLO = "GeoHub-SoilSite – Prova penetrometrica dinamica";
// Versioni del rilascio (verificate da test/rilascio.test.mjs e da pubblica.yml).
export const VERSIONE_APP = "1.0.4";
export const VERSIONE_CATALOGO = "1.0";
// NTC 2018 §6.2.2 (S.O. n. 8 alla G.U. n. 42/2018, p. 185); Circolare n. 7/2019, C6.2.2.3 e C6.2.2.4 (S.O. n. 5 alla G.U. n. 35/2019, p. 177).
export const DICITURA = "Il presente documento non attribuisce valori caratteristici né di progetto ai parametri geotecnici. " +
  "La caratterizzazione e la modellazione geotecnica sono responsabilità del progettista (NTC 2018, §6.2.2). " +
  "Per l'individuazione e la scelta dei valori caratteristici si vedano i §§ C6.2.2.3 e C6.2.2.4 della Circolare n. 7/2019.";
const NF = "non fornito";

const num = (x) => typeof x === "number" && Number.isFinite(x);
const testo = (s) => (typeof s === "string" && s.trim() ? s.trim() : NF);
// valori dello strumento e dei pesi di volume come inseriti, fino a 6 cifre significative, con virgola decimale
const valore = (x) => (num(x) ? String(Number(x.toPrecision(6))).replace(".", ",") : NF);
const f1 = (x) => (x === null ? "—" : x.toFixed(1).replace(".", ","));
const f2 = (x) => (x === null ? "—" : x.toFixed(2).replace(".", ","));

const STRUMENTO = [
  ["m_maglio_kg", "Massa del maglio (kg)", "massa del maglio"], ["h_caduta_m", "Altezza di caduta (m)", "altezza di caduta"],
  ["A_punta_m2", "Area della punta (m²)", "area della punta"], ["angolo_punta_deg", "Angolo della punta (°)", "angolo della punta"],
  ["passo_m", "Passo di misura (m)", "passo di misura"], ["m_aste_per_m_kg_m", "Massa aste per metro (kg/m)", "massa aste per metro"],
  ["lunghezza_aste_m", "Lunghezza di un'asta (m)", "lunghezza di un'asta"], ["m_incudine_guida_kg", "Massa incudine e guida (kg)", "massa incudine e guida"],
];

/** opz: { dataStampa (gg/mm/aaaa), allegato (facoltativo), avvisoPreset (testo dell'interfaccia, facoltativo) }. */
export function datiStampa(p, opz = {}) {
  if (p?.tipo_prova === "CPTM") return datiStampaCptm(p, opz); // v0.5.0: stampa propria della CPTM
  const dataStampa = opz.dataStampa ?? new Date().toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric" });
  const intestazione = { titolo: TITOLO, cantiere: testo(p.cantiere), id: testo(p.id) };
  const piede = `GeoHub-SoilSite ${VERSIONE_APP} · catalogo ${VERSIONE_CATALOGO} · stampato il ${dataStampa}`;
  const esito = (bloccata, sezioni = []) => ({ titolo: TITOLO, intestazione, piede, bloccata, sezioni });

  const errori = valida(p);
  if (errori.length || (p.letture ?? []).some((r) => Number.isNaN(r.z_m) || Number.isNaN(r.N) || Number.isNaN(r.Nr)))
    return esito("Stampa non disponibile: i dati hanno errori (vedi Controlli).");
  if (!(p.letture ?? []).length) return esito("Stampa non disponibile: nessuna lettura inserita.");

  const par = sezioneParametri(p, opz, 8, [DICHIARAZIONE_BOZZE]); // v1.0, D1–D2: sezione facoltativa
  if (par?.bloccata) return esito(par.bloccata);
  const s = p.strumento, riv = s.rivestimento_usato === true;
  const ass = assegnaLetture(p), st = statisticheStrati(p), prof = datiProfilo(p), colonna = datiColonna(p), ten = tensioniLetture(p);
  const rpd = rpdLetture(p), stRpd = statisticheRpdStrati(p), nsp = nsptEqLetture(p);

  // 1. Identificazione
  const id = [["Cantiere", testo(p.cantiere)], ["Identificativo prova", testo(p.id)], ["Data della prova", testo(p.data_prova)],
    ["Data di stampa", dataStampa], ["Versione dell'app", VERSIONE_APP], ["Versione del catalogo", VERSIONE_CATALOGO]];
  if (typeof opz.allegato === "string" && opz.allegato.trim()) id.push(["Allegato n.", opz.allegato.trim()]);

  // 2. Strumento
  const strumento = [["Classe", s.classe ?? NF], ...(s.preset ? [["Preset", s.preset]] : []),
    ...STRUMENTO.map(([k, et]) => [et, valore(s[k])]), ["Prova con rivestimento", riv ? "sì" : "no"],
    ...(riv ? [["Caduta sul rivestimento H′ (m)", valore(s.H_rivestimento_m)]] : []),
    ["β (Pasqualini 1983; SPT di riferimento AGI 1977)", nsp.beta.ok ? nsp.beta.beta.toFixed(3).replace(".", ",") : `non calcolato (${nsp.beta.motivo})`],
    // E_R dichiarato (audit del 15/12/2026, voce 2): solo con la sezione dei parametri stimati (fuori dal rapporto base, decisione del 09/12)
    ...(par ? [["E_R del penetrometro (%)", valore(s.E_R_percento)], ["Origine di E_R", s.E_R_origine ?? NF], ["Motivazione di E_R", testo(s.E_R_motivazione)]] : [])];

  // 3. Strati e falda
  const strati = [...(p.strati ?? [])].sort((a, b) => a.z_da_m - b.z_da_m).map((x) =>
    [x.id, fmt(x.z_da_m), fmt(x.z_a_m), testo(x.natura), valore(x.gamma_kN_m3), valore(x.gamma_sat_kN_m3)]);
  const q = p.falda?.quota_m;

  // 4. Profilo
  const notaProfilo = prof.falda && !prof.falda.nel_grafico
    ? `Falda a ${fmt(prof.falda.quota)} m dal piano campagna, sotto il fondo dell'asse (${prof.asseY.max} m).` : null;

  // 5. Statistiche (stessi valori e formati dello schermo)
  const e = st.esclusioni;
  const statistiche = {
    titolo: "5. Statistiche per strato (N grezzo)",
    tabella: { intestazione: ["Strato", "Intervallo (m)", "Natura", "n", "Media", "Mediana", "s", "Min", "Max", "Avviso"],
      righe: st.strati.map((x) => [x.id, `${fmt(x.z_da_m)}–${fmt(x.z_a_m)}`, x.natura || "—", String(x.n), f1(x.media), f1(x.mediana),
        x.n === 1 ? "non definita" : f1(x.s), x.min === null ? "—" : String(x.min), x.max === null ? "—" : String(x.max), x.avviso ?? ""]) },
    esclusioni: `Letture escluse dalle statistiche: a cavallo ${e.a_cavallo} · escluse ${e.esclusa} · non assegnate ${e.non_assegnata} · ` +
      `preforo ${e.preforo} · rifiuto ${e.rifiuto} · mancanti ${e.mancante}.`,
    soglie: `Soglie di avviso sul numero di letture: «statistiche poco rappresentative» con n < ${st.soglie.soglia_poco_rappresentative}; ` +
      `«numero di letture limitato» con n < ${st.soglie.soglia_limitato}.`,
    definizioni: "Entrano solo le letture valide assegnate a uno strato (automaticamente o per scelta). Media aritmetica; mediana (con n pari, " +
      "media dei due valori centrali); s = deviazione standard campionaria (divisore n − 1). Nessun valore caratteristico.",
    // v1.0.4: R_pd per strato (correla → aggrega), stesse definizioni e soglie di N
    rpd: { titolo: "R_pd per strato (MPa)",
      tabella: { intestazione: ["Strato", "Intervallo (m)", "Natura", "n", "Media", "Mediana", "s", "Min", "Max", "N = 0", "Avviso"],
        righe: stRpd.strati.map((x) => [x.id, `${fmt(x.z_da_m)}–${fmt(x.z_a_m)}`, x.natura || "—", String(x.n), f2(x.media), f2(x.mediana),
          x.n === 1 ? "non definita" : f2(x.s), f2(x.min), f2(x.max), String(x.n_N0), [x.avviso, x.avviso_N0].filter(Boolean).join("; ")]) },
      nota: `${AVVERTENZA_RPD} R_pd = q_d calcolata per lettura e poi aggregata per strato; mai da un N medio.` },
    istogrammi: st.strati.filter((x) => x.istogramma).map((x) => ({
      titolo: `Strato ${x.id}${x.natura ? " – " + x.natura : ""}: istogramma di N, classi di ampiezza ${x.istogramma.ampiezza} ${x.istogramma.ampiezza === 1 ? "colpo" : "colpi"}`,
      classi: x.istogramma.classi.map((k) => ({ etichetta: x.istogramma.ampiezza === 1 ? String(k.da) : `${k.da}–${k.a}`, conteggio: k.conteggio })) })),
  };

  // 6. Letture: dati grezzi, strato, tratto e tensioni verticali (v0.2, 08/12/2026); R_pd esclusa
  const nomeStrato = (sid) => { const x = (p.strati ?? []).find((y) => y.id === sid); return x ? `${sid}${x.natura ? " – " + x.natura : ""}` : sid; };
  const cellaStrato = (a) => ({ assegnata: nomeStrato(a.strato), scelta: `${nomeStrato(a.strato)} (scelta)`, a_cavallo: "a cavallo, senza scelta",
    esclusa: "esclusa", non_assegnata: "non assegnata" })[a.stato_assegnazione] ?? "—";
  const cellaTratto = (a) => a.stato_assegnazione === "non_applicabile" || a.z_inizio === null ? "—"
    : Math.abs(a.z_fine - a.z_inizio) <= 1e-9 ? "0,0" : `${fmt(a.z_inizio)}–${fmt(a.z_fine)}`;
  const letture = {
    intestazione: ["z (m)", riv ? "Np (colpi punta)" : "N (colpi)", ...(riv ? ["Nr (colpi rivestimento)"] : []), "Stato", "Strato", "Tratto (m)", "σv0 (kPa)", "u0 (kPa)", "σ′v0 (kPa)",
      "N_SPT,eq", "R_pd (MPa)"],
    righe: p.letture.map((r, i) => [fmt(r.z_m), r.stato === "valida" ? String(r.N) : "—", ...(riv ? [r.stato === "valida" ? String(r.Nr) : "—"] : []),
      r.stato, cellaStrato(ass.righe[i]), cellaTratto(ass.righe[i]),
      f1(ten.righe[i].sigma_v0), f1(ten.righe[i].u0), f1(ten.righe[i].sigma_v0_eff),
      f1(nsp.righe[i].valore), rpd.righe[i].codice === "calcolata" ? f2(rpd.righe[i].qd / 1e6) : "—"]),
  };

  // 7. Avvisi (assegnazione e strumento), note e dicitura
  const mancanti = [...(s.classe ? [] : ["classe"]), ...STRUMENTO.filter(([k]) => !num(s[k])).map(([, , nome]) => nome),
    ...(riv && !num(s.H_rivestimento_m) ? ["caduta sul rivestimento H′"] : [])];
  const avvisi = [...(opz.avvisoPreset ? [opz.avvisoPreset] : []),
    ...(mancanti.length ? [`Strumento: campi non forniti: ${mancanti.join(", ")}.`] : []), ...avvisiClasse(s), ...avvisiCampoNormale(p), ...ass.avvisi, ...colonna.avvisi, ...ten.avvisi];
  const note = [...(p.note?.trim() ? [`Prova: ${p.note.trim()}`] : []), ...(s.note?.trim() ? [`Strumento: ${s.note.trim()}`] : [])];

  return esito(null, [
    { titolo: "1. Identificazione", righe: id },
    { titolo: "2. Strumento", righe: strumento },
    { titolo: "3. Strati e falda", tabella: { intestazione: ["Strato", "Da (m)", "A (m)", "Natura", "γ (kN/m³)", "γsat (kN/m³)"], righe: strati },
      falda: num(q) ? `${fmt(q)} m dal piano campagna` : p.falda?.non_rilevata === true ? "non rilevata entro la profondità della prova" : "non dichiarata" },
    { titolo: "4. Profilo N/profondità", profilo: prof, colonna, dichiarazioneRetini: DICHIARAZIONE_RETINI, nota: notaProfilo,
      descrizione: "Ogni lettura valida è un gradino: N costante lungo il proprio tratto, dalla profondità della riga precedente (o dal fondo del preforo) " +
        "alla profondità z, senza normalizzazione a 10 o 20 cm. Dopo un rifiuto o una lettura mancante il profilo resta vuoto nell'intervallo non misurato. " +
        `${DICHIARAZIONE_RIFIUTO} Lo stile della linea indica se la lettura entra nelle statistiche per strato.` },
    statistiche,
    { titolo: "6. Letture", tabella: letture,
      descrizione: "Tratto: dalla profondità della riga precedente, di qualunque stato (o, per la prima riga, dal fondo del preforo o dal piano campagna), " +
        `alla profondità z della lettura. ${DICHIARAZIONE_RIFIUTO} ${ten.dichiarazioni.join(" ")}`,
      // C5 dell'audit: la nota sul test numerico interno resta nell'interfaccia, non nel rapporto
      dichiarazioni: [DICITURA_BETA, `R_pd: ${AVVERTENZA_RPD}`, ...DICHIARAZIONI_RPD.filter((x) => !x.startsWith("Test numerico interno")), ...rpd.avvisi] },
    { titolo: "7. Avvisi, note e dicitura", avvisi, note, dicitura: DICITURA },
    ...(par ? [par] : []),
    sezioneDifferenze(p, par ? 9 : 8),
  ]);
}
