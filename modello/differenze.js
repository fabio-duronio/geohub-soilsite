// «Differenze attese rispetto ad altri programmi» (v1.0.4, scheda approvata il 16/12/2026, voce 3).
// Testo fisso, uguale in METODI.md e nel rapporto (bloccato da test/differenze.test.mjs). Convenzioni generiche, nessun nome di programma.
// Ogni voce spiega perché un rapporto prodotto con un altro programma può dare valori diversi a parità di dati.
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.

export const TITOLO_DIFFERENZE = "Differenze attese rispetto ad altri programmi";

export const INTRO_DIFFERENZE = "A parità di dati, un altro programma può dare valori diversi per le convenzioni elencate qui sotto. " +
  "Le differenze non indicano un errore di calcolo: confrontare sempre convenzione e ingressi prima dei numeri.";

export const DIFFERENZE_DP = Object.freeze([
  "β è calcolato dallo strumento dichiarato (metodo di Pasqualini, 1983, Tav. 11.2, con le masse di aste e incudine escluse nella DP e nella SPT) e dalla SPT di riferimento AGI 1977, §8.1 (63,5 kg; 0,76 m; Ø 51 mm). " +
    "La Tav. 11.2 usa per la SPT 0,75 m: con quel valore β aumenta dell'1,3 %. Alcuni programmi usano un coefficiente fisso o una SPT di riferimento diversa (es. caduta 0,762 m e Ø 50,8 mm): lo scarto tipico è dell'1 %, maggiore se il coefficiente non è ricalcolato dall'area della punta dichiarata.",
  "N_SPT,eq = β · N è riferito all'energia teorica di caduta libera: non è N60. N60,E applica l'E_R dichiarato dall'utente; non si applicano correzioni per aste, campionatore e foro.",
  "R_pd: m′ comprende aste intere e incudine e guida, con n = ⌊z/L⌋ + 1 aste, punta esclusa (EN ISO 22476-2:2005, Allegato E). " +
    "Programmi che contano le aste da una prima giunzione diversa (es. a 0,40 m, poi una ogni metro) danno scarti locali, fino a circa il 10 % nei primi metri, nelle letture in cui il conteggio differisce di un'asta.",
  "Nessuna correzione di N in falda (riduzione dei valori alti di N negli strati sotto falda).",
  "Nessun coefficiente di riduzione della resistenza dinamica privo di fonte dichiarata.",
  "Una sola correlazione per parametro, con autore, equazione e pagina; nessuna tabella con più autori per lo stesso parametro.",
  "C_N ≤ 1,7 (Youd, Idriss et al. 2001); alcuni programmi usano limiti diversi (es. 2).",
  "Valore per strato con due percorsi, correla → aggrega e aggrega → correla, con la differenza mostrata; alcuni programmi usano la sola media di N dello strato moltiplicata per il coefficiente.",
  "Nessuna pressione ammissibile ricavata dalla resistenza dinamica. Nessun valore caratteristico: la scelta resta del progettista (NTC 2018, §6.2.2; Circolare n. 7/2019, C6.2.2.3 e C6.2.2.4).",
  "Unità SI (kPa, MPa); i rapporti in kg/cm² arrotondano in modo diverso.",
]);

export const DIFFERENZE_CPTM = Object.freeze([
  "q_c e f_s sono usate come fornite dall'operatore: l'app non corregge q_c per il peso delle aste interne (campo informativo, ASTM D3441-98) e non applica costanti di trasformazione.",
  "f_s è attribuita alla stessa quota di q_c (convenzione dell'app); alcuni programmi la spostano di un passo sopra o sotto, con valori di R_f e medie per strato diversi.",
  "Una lettura con f_s mancante è esclusa dalle statistiche di f_s, non contata come zero; le righe di preforo non entrano nelle medie.",
  "Le letture sul limite tra due strati restano fuori dalle statistiche finché il geologo non sceglie lo strato.",
  "Una sola correlazione per parametro, con autore, equazione e pagina; nessuna tabella con più autori per lo stesso parametro. Dr, φ′ e M delle sabbie usano q_c convertita da meccanica a elettrica (Kulhawy & Mayne 1990, Fig. B-5).",
  "Nessun valore caratteristico: la scelta resta del progettista (NTC 2018, §6.2.2; Circolare n. 7/2019, C6.2.2.3 e C6.2.2.4).",
  "Unità SI (kPa, MPa); i rapporti in kg/cm² arrotondano in modo diverso.",
]);

/** Sezione del rapporto: { titolo, intro, voci } per il tipo di prova. */
export function sezioneDifferenze(p, numero) {
  return { titolo: `${numero}. ${TITOLO_DIFFERENZE}`, differenze: true, intro: INTRO_DIFFERENZE,
    voci: [...(p?.tipo_prova === "CPTM" ? DIFFERENZE_CPTM : DIFFERENZE_DP)] };
}
