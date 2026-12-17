// GeoHub-SoilSite — etichette sintetiche per la colonna «Avviso» della tabella delle letture (v0.4.2, solo presentazione).
// Il testo completo di ogni avviso o motivo resta consultabile nella cella (suggerimento ed espansione); nessun calcolo cambia.
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.

// Testi noti → etichetta breve (in ordine: vince la prima regola che corrisponde).
const REGOLE = [
  [/^comportamento dichiarato: .*; correlazione per terreni/, "comportam. in contrasto"],
  [/^comportamento dichiarato:/, "comportam. dichiarato"],
  [/comportamento \w+ scelto senza motivazione/, "manca motivazione"],
  [/^N = 0:/, "N = 0"],
  [/σ′v0 > 300 kPa/, "σ′v0 > 300 kPa"],
  [/^σ′v0 > 200 kPa/, "σ′v0 > 200 kPa"],
  [/^Dr > 100 %/, "Dr > 100 %"],
  [/^Dr fuori da/, "Dr fuori 0,35–0,85"],
  [/^σ′v0 fuori da 49–245 kPa/, "σ′v0 fuori 49–245 kPa"],
  [/^strato con componente coesiva o organica .*\bDr\b/, "Dr: strato coesivo"],
  [/^φ′: z < 2 m/, "φ′: z < 2 m"],
  [/^φ′: strato con componente coesiva/, "φ′: strato coesivo"],
  // v1.0.2 (audit 5, R1): l'etichetta segue la causa reale del «—» di φ′
  [/N = 0: correlazione non applicabile/, "N = 0"],
  [/^φ′ non calcolato: σ′v0/, "φ′: manca σ′v0"],
  [/^c_u: strato senza/, "c_u: strato granulare"],
  [/^c_u: N_k = .* fuori da 7–18/, "N_k fuori 7–18"],
  [/^N_k non dichiarato/, "N_k mancante"],
  [/^origine e motivazione di N_k/, "N_k senza origine"],
  [/^E′: strato senza sabbia/, "E′: senza sabbia"],
  [/diverso dal passo di calcolo/, "Δ ≠ passo"],
  [/E_R non dichiarato/, "E_R mancante"],
  [/E_R non valido/, "E_R non valido"],
  [/E_R senza origine/, "E_R senza origine"],
];
const MAX = 28;

/** Etichetta breve di un avviso o motivo: regola nota oppure ultimo passaggio del motivo, senza parentesi, accorciato. */
export function etichettaAvviso(testo) {
  const t = String(testo ?? "").trim();
  const r = REGOLE.find(([re]) => re.test(t));
  if (r) return r[1];
  let s = t;
  while (/\s*\([^()]*\)/.test(s)) s = s.replace(/\s*\([^()]*\)/g, "");
  s = s.split(": ").at(-1).trim();
  return s.length > MAX ? s.slice(0, MAX - 1).trimEnd() + "…" : s;
}

/** Testo della colonna (avvisi uniti da « · ») → { completi: testi interi, brevi: etichette senza ripetizioni }. */
export function avvisiRiga(testo) {
  const completi = String(testo ?? "").split(" · ").map((x) => x.trim()).filter(Boolean);
  return { completi, brevi: [...new Set(completi.map(etichettaAvviso))] };
}
