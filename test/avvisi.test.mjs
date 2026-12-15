// Etichette sintetiche della colonna «Avviso» (v0.4.2, solo presentazione; claude/soilsite-v042-km1990-specifica.md, §3).
// Ogni testo noto ha un'etichetta breve; il testo completo resta disponibile (avvisiRiga().completi).
import assert from "node:assert/strict";
import { etichettaAvviso, avvisiRiga } from "../app/avvisi.js";
import { AVVISO_DR, AVVISO_SV, AVVISO_DR_100, AVVISO_N0, AVVISO_COESIVO } from "../moduli/dr.js";
import { AVVISO_PHI_Z, AVVISO_PHI_COESIVO, AVVISO_CU_GRANULARE, AVVISO_E_SABBIA } from "../moduli/km1990.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const casi = [
  [AVVISO_N0, "N = 0"], [AVVISO_DR, "Dr fuori 0,35–0,85"], [AVVISO_SV, "σ′v0 fuori 49–245 kPa"], [AVVISO_DR_100, "Dr > 100 %"],
  [AVVISO_COESIVO, "Dr: strato coesivo"], [AVVISO_PHI_Z, "φ′: z < 2 m"], [AVVISO_PHI_COESIVO, "φ′: strato coesivo"],
  [AVVISO_CU_GRANULARE, "c_u: strato granulare"], [AVVISO_E_SABBIA, "E′: senza sabbia"],
  ["σ′v0 > 200 kPa: risultati dell'eq. 9 incerti (Youd, Idriss et al. 2001, p. 820)", "σ′v0 > 200 kPa"],
  ["C_N non calcolato: σ′v0 > 300 kPa: oltre 300 kPa l'eq. 9 non va applicata (Youd, Idriss et al. 2001, p. 821)", "σ′v0 > 300 kPa"],
  ["φ′ non calcolato: σ′v0 non calcolata: falda non dichiarata", "φ′: manca σ′v0"],
  ["φ′ non calcolato: N = 0: correlazione non applicabile", "N = 0"],
  ["N60,E non calcolato: E_R non dichiarato", "E_R mancante"],
  ["N60,E non calcolato: N_SPT,eq non calcolato: lettura mancante", "lettura mancante"],
  ["N60,E non calcolato: N_SPT,eq non calcolato: intervallo di conteggio Δ diverso dal passo di calcolo (Δ 1,0 m, passo 2,5 m)", "Δ ≠ passo"],
  ["N60,E non calcolato: N_SPT,eq non calcolato: β non calcolata (dato mancante o non valido: m)", "β non calcolata"],
  ["dati con errori", "dati con errori"],
];
for (const [t, e] of casi) ok(etichettaAvviso(t) === e, `«${t}» → «${etichettaAvviso(t)}»`);
ok(etichettaAvviso("x: " + "a".repeat(40)).length === 28 && etichettaAvviso("x: " + "a".repeat(40)).endsWith("…"), "accorciata a 28 caratteri");
for (const [t] of casi) ok(etichettaAvviso(t).length <= 28, `breve: ${etichettaAvviso(t)}`);
const r = avvisiRiga([AVVISO_SV, AVVISO_PHI_Z, AVVISO_CU_GRANULARE].join(" · "));
ok(JSON.stringify(r.completi) === JSON.stringify([AVVISO_SV, AVVISO_PHI_Z, AVVISO_CU_GRANULARE]), "testi completi conservati");
ok(r.brevi.join(" · ") === "σ′v0 fuori 49–245 kPa · φ′: z < 2 m · c_u: strato granulare", r.brevi.join(" · "));
ok(avvisiRiga("").completi.length === 0 && avvisiRiga(null).brevi.length === 0, "riga senza avvisi");
console.log("ok avvisi:", n, "controlli");
