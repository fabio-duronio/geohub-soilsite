// GeoHub-SoilSite — coefficiente β di normalizzazione energetica DP/SPT. STATO: calcolabile con avvertenza (v1.0.4).
// Metodo: Pasqualini (1983), «Standard Penetration Test», XI Ciclo delle Conferenze di Geotecnica di Torino, Tav. 11.2, nota (**), p. 82:
// α = Q1/Q2 = m1·h1·e2·A2/(m2·h2·e1·A1), senza masse delle aste (formula e direzione lette sull'originale). Parametri: SPT di riferimento
// AGI 1977 (sotto). Interfaccia, test e rapporto (sezione Strumento).
// Specifica approvata il 08/12/2026, claude/soilsite-beta-specifica.md.
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// Fonte: EN ISO 22476-2:2005, Allegato E (informativo), eq. E.3, p. 26: q_d = m/(m + m′) · m·g·h / (A·e).
// Convenzione C1: m′ = 0 nella DP e nella SPT. Con e = δ/N e uguale q_d nelle due prove: N_SPT = β·N, con
//   β = [m·g·h/(A·δ)]_DP / [m·g·h/(A·δ)]_SPT.
// Prova SPT di riferimento: AGI 1977, §8.1 — maglio 63,5 kg, caduta 0,76 m (§8.1.2, pp. 77–78); campionatore
// Ø esterno 51 mm (Fig. 8.1, p. 78); avanzamento 0,30 m (N2 + N3, §8.1.4, p. 79).
// Unità: kg, m, m²; lavoro specifico per colpo in kJ/m². β è un valore per prova: non si salva; dalla v1.0.4 compare nello Strumento del rapporto.
export const G = 9.81; // m/s²

export const SPT_RIFERIMENTO = Object.freeze({
  m_kg: 63.5,
  h_m: 0.76,
  diametro_m: 0.051,
  A_m2: Math.PI / 4 * 0.051 ** 2,
  delta_m: 0.30,
});

export const DICITURA_BETA =
  "β — coefficiente di normalizzazione energetica DP/SPT, metodo di Pasqualini (1983), Tav. 11.2, nota (**), p. 82, con la SPT di riferimento AGI 1977. " +
  "Rapporto tra il lavoro specifico nominale per colpo e per unità di avanzamento della prova DP e quello della prova SPT di riferimento: " +
  "N_SPT,eq = β · N_DP. Le masse delle aste e dell'incudine non sono incluse né nella DP " +
  "né nella SPT. L'ipotesi di uguale resistenza dinamica tra punta conica DP e campionatore SPT è un'assunzione di " +
  "normalizzazione, non una misura. β non è una conversione normativa NDP→NSPT; N_SPT,eq è un valore normalizzato, " +
  "non una misura SPT (Pasqualini 1983, pp. 80–81; AGI 1977, §8.2.1).";

export const RIFERIMENTI_BETA = [
  "Formula: Pasqualini (1983), «Standard Penetration Test», XI Ciclo delle Conferenze di Geotecnica di Torino, Politecnico di Torino, " +
  "Tav. 11.2, nota (**), p. 82: α = Q1/Q2 = m1·h1·e2·A2/(m2·h2·e1·A1), cioè Q = m·h/(A·e), senza la massa delle aste; " +
  "nella stessa forma (m′ = 0) coincide con la EN ISO 22476-2:2005, Allegato E (informativo), eq. E.3. Direzione: β = Q_DP/Q_SPT e N_SPT,eq = β · N_DP " +
  "(nella Tav. 11.2 la SPT ha α = 1,50 rispetto alla DPB, cioè N_SPT = 1,5 · N_DPB).",
  "Differenza dichiarata: la Tav. 11.2 usa per la SPT h = 0,75 m e A = 0,002 m²; SoilSite usa la SPT di riferimento AGI 1977 (0,76 m; Ø 51 mm). " +
  "Con i dati di Pasqualini e l'area esatta, β di una DPSH-B da 20 cm² sarebbe 1,532 invece di 1,512 (+1,3 %).",
  "Limite d'uso (Pasqualini 1983, pp. 80–81): i rapporti N/N_SPT richiedono ulteriori verifiche, non sono estendibili a prove e terreni diversi " +
  "e il passaggio da N a N_SPT aggiunge un'approssimazione a quelle di N_SPT e delle correlazioni.",
  "Prova SPT di riferimento: AGI 1977, §8.1 — maglio 63,5 kg, caduta 0,76 m, campionatore Ø esterno 51 mm (A = 20,43 cm²), avanzamento 0,30 m.",
  "Test numerico interno: controlla il codice, non convalida la formula.",
];

const DATI = [["m_maglio_kg", "massa del maglio"], ["h_caduta_m", "altezza di caduta"], ["A_punta_m2", "area della punta"], ["passo_m", "passo di misura"]];
const pos = (x) => typeof x === "number" && Number.isFinite(x) && x > 0;
const lavoro = (m, h, A) => (m * G * h) / A / 1000; // kJ/m² per colpo

/** β dello strumento della prova. Restituisce { ok, beta, lavoro_DP_kJ_m2, lavoro_SPT_kJ_m2, motivo }. */
export function calcolaBeta(s) {
  const st = s ?? {};
  const mancanti = DATI.filter(([k]) => !pos(st[k])).map(([, nome]) => nome);
  const S = SPT_RIFERIMENTO, lavoro_SPT_kJ_m2 = lavoro(S.m_kg, S.h_m, S.A_m2);
  if (mancanti.length) return { ok: false, beta: null, lavoro_DP_kJ_m2: null, lavoro_SPT_kJ_m2, motivo: `manca: ${mancanti.join(", ")}` };
  const lavoro_DP_kJ_m2 = lavoro(st.m_maglio_kg, st.h_caduta_m, st.A_punta_m2);
  const beta = (lavoro_DP_kJ_m2 / st.passo_m) / (lavoro_SPT_kJ_m2 / S.delta_m);
  return { ok: true, beta, lavoro_DP_kJ_m2, lavoro_SPT_kJ_m2, motivo: null };
}
