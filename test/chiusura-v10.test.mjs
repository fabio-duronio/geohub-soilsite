// Chiusura della v1.0.0 (scheda SoilSite 1.0 approvata il 15/12/2026): funzioni complete, metodi in bozza.
// Sostituisce test/chiusura-v05.test.mjs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VERSIONE_APP, VERSIONE_CATALOGO } from "../modello/stampa.js";
import { CATALOGO } from "../catalogo/catalogo.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
ok(VERSIONE_APP === "1.0.0", "VERSIONE_APP = 1.0.0");
ok(VERSIONE_CATALOGO === "1.0", "VERSIONE_CATALOGO = 1.0");

const ch = readFileSync("CHANGELOG.md", "utf8").split("\n");
const titoli = ch.filter((r) => r.startsWith("## "));
ok(titoli[0] === "## App 1.0.0 — 2026-12-15", "primo titolo del CHANGELOG = App 1.0.0 — 2026-12-15");
ok(titoli[1] === "## App 0.5.2 — 2026-12-14", "secondo titolo = App 0.5.2");
const s10 = ch.slice(1, ch.indexOf(titoli[1])).join("\n");
for (const f of ["Fig. B-5", "eq. 2-21c", "Fig. 4-17", "Fig. 5-16", "eq. 6-14", "eq. 6-13", "Fig. 6-9", "genesi", "Includi i parametri stimati", "0.5.2 restano validi", "bozza"])
  ok(s10.includes(f), `CHANGELOG 1.0.0 contiene «${f}»`);
ok(!titoli.some((t) => /non rilasciato/i.test(t)), "nessuna sezione «Non rilasciato»");

const met = readFileSync("METODI.md", "utf8");
ok(/## Cosa fa la v1\.0/.test(met) && /## Cosa non fa/.test(met) && /non metodi promossi/.test(met), "METODI: v1.0, cosa non fa, metodi non promossi");
ok(/solo\*\* per Dr, φ′ e M delle sabbie/.test(met), "METODI: conversione solo per Dr, φ′ e M delle sabbie");
const rdm = readFileSync("README.md", "utf8");
ok(rdm.includes("](METODI.md)") && rdm.includes("https://fabio-duronio.github.io/geohub-soilsite/") && /NTC 2018, §6\.2\.2/.test(rdm), "README: collegamenti e dicitura");
ok(!/Retini in nero per scelta/.test(rdm), "README: retini colorati");
ok(/sabbia limosa/.test(rdm) && /richiede α/.test(rdm) && /sabbia limosa/.test(s10) && /richiede α/.test(s10), "README e CHANGELOG: limite A5 dichiarato");
ok(/discontinuità di α/.test(s10) && /1 < OCR ≤ 1,5/.test(s10), "CHANGELOG: scelta discreta NC/OC e avviso");

for (const id of ["qc", "fs", "Rf"]) ok(CATALOGO[id]?.stato_uso === "calcolabile", `catalogo: ${id} calcolabile`);
for (const id of ["I_D", "phi", "S_u", "E_ds", "moduli", "Su_cpt", "Dr_cpt", "phi_cpt", "M_cpt"])
  ok(CATALOGO[id]?.stato_fonte === "bozza" && CATALOGO[id]?.stato_uso === "calcolabile" && CATALOGO[id].inclusione_documenti_ufficiali === "rapporto_facoltativo", `catalogo: ${id} in bozza, rapporto facoltativo`);
ok(CATALOGO.E_cpt?.stato_uso === "disabilitata", "catalogo: E_cpt disabilitato");
ok(CATALOGO.R_pd?.inclusione_documenti_ufficiali === "no", "catalogo: R_pd fuori dal rapporto");
console.log(`ok chiusura v1.0 (${n} controlli)`);
