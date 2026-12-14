// Chiusura della v0.5.0 (decisione del 12/12/2026: archivio della CPT a punta meccanica, senza correlazioni;
// specifica claude/soilsite-v050-cpt-specifica.md); sostituisce test/chiusura-v04.test.mjs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VERSIONE_APP, VERSIONE_CATALOGO } from "../modello/stampa.js";
import { CATALOGO } from "../catalogo/catalogo.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
ok(/^0\.5\.\d+$/.test(VERSIONE_APP), "VERSIONE_APP della serie 0.5 (0.5.2 dal 14/12/2026)");
ok(VERSIONE_CATALOGO === "0.5", "VERSIONE_CATALOGO = 0.5");

const ch = readFileSync("CHANGELOG.md", "utf8").split("\n");
const titoli = ch.filter((r) => r.startsWith("## "));
// dalla 0.5.1 (13/12/2026) la sezione 0.5.0 non è più la prima: la si cerca per titolo
const i05 = titoli.indexOf("## App 0.5.0 — 2026-12-12");
ok(titoli[0] === "## App 0.5.2 — 2026-12-14", "primo titolo del CHANGELOG = App 0.5.2 — 2026-12-14");
ok(titoli[1] === "## App 0.5.1 — 2026-12-13", "secondo titolo = App 0.5.1 — 2026-12-13");
ok(i05 === 2, "titolo App 0.5.0 — 2026-12-12 subito dopo la 0.5.1");
ok(titoli[i05 + 1] === "## App 0.4.2 — 2026-12-10", "titolo successivo = App 0.4.2 — 2026-12-10");
ok(!titoli.some((t) => /non rilasciato/i.test(t)), "nessuna sezione «Non rilasciato»");
const s05 = ch.slice(ch.indexOf(titoli[i05]) + 1, ch.indexOf(titoli[i05 + 1])).join("\n");
ok(/punta meccanica/i.test(s05) && /senza correlazioni/i.test(s05) && /catalogo dei metodi 0\.5/i.test(s05), "CHANGELOG 0.5.0: CPTM, senza correlazioni, catalogo 0.5");
ok(s05.includes("R_f") && s05.includes("rapporto di attrito meccanico") && s05.includes("ASTM D3441"), "CHANGELOG 0.5.0: R_f, ASTM D3441");
ok(/versione_schema/.test(s05) && /file DP/.test(s05) && /invariat/.test(s05), "CHANGELOG 0.5.0: schema 2 solo per CPTM, file DP invariati");
ok(/modulo edometrico/.test(s05) && /v0\.4\.3/.test(s05), "CHANGELOG 0.5.0: M rinviato alla v0.4.3");

// dal 13/12/2026 il dettaglio tecnico è in METODI.md; il README è la presentazione breve con il collegamento
const readme = readFileSync("METODI.md", "utf8");
ok(/## Cosa fa la v0\.5/.test(readme) && /## Cosa non fa/.test(readme), "METODI: sezioni «Cosa fa la v0.5» e «Cosa non fa»");
ok(!/## Cosa fa la v0\.4/.test(readme), "METODI: nessuna sezione «Cosa fa la v0.4»");
ok(/CPT a punta meccanica/i.test(readme) && /eq\. 4-61/.test(readme) && /N_k/.test(readme) && /bozza/.test(readme), "METODI: CPTM con c_u in bozza (v0.5.2)");
const s052 = ch.slice(0, ch.indexOf(titoli[1])).join("\n");
ok(/c_u/.test(s052) && /eq\. 4-61/.test(s052) && /N_k/.test(s052) && /Tensioni/.test(s052) && /0\.5\.1 restano validi/.test(s052), "CHANGELOG 0.5.2: c_u, N_k, tensioni, file 0.5.1 validi");
const rdm = readFileSync("README.md", "utf8");
ok(rdm.includes("](METODI.md)") && rdm.includes("https://fabio-duronio.github.io/geohub-soilsite/") && /NTC 2018, §6\.2\.2/.test(rdm), "README: collegamenti all'app e a METODI.md, dicitura sui valori caratteristici");

for (const id of ["qc", "fs", "Rf"]) ok(CATALOGO[id]?.stato_uso === "calcolabile", `catalogo: ${id} calcolabile`);
for (const id of ["Dr_cpt", "phi_cpt", "E_cpt", "M_cpt"]) ok(CATALOGO[id]?.stato_uso === "disabilitata", `catalogo: ${id} disabilitata`);
ok(CATALOGO.Su_cpt?.stato_fonte === "bozza" && CATALOGO.Su_cpt?.stato_uso === "calcolabile", "catalogo: Su_cpt in bozza dalla 0.5.2");
// le voci DP della 0.4 restano
for (const id of ["I_D", "phi", "S_u", "E_ds"]) ok(CATALOGO[id]?.stato_fonte === "bozza", `catalogo: ${id} in bozza invariata`);
console.log(`ok chiusura v0.5 (${n} controlli)`);
