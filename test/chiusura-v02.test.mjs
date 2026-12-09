// Chiusura della v0.2.0 (specifica approvata il 09/12/2026, claude/soilsite-chiusura-v02-specifica.md):
// versioni, CHANGELOG e README allineati a ciò che il codice fa; R_pd resta in bozza.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VERSIONE_APP, VERSIONE_CATALOGO } from "../modello/stampa.js";
import { CATALOGO } from "../catalogo/catalogo.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// 1. Versioni
ok(VERSIONE_APP === "0.2.0", "VERSIONE_APP = 0.2.0");
ok(VERSIONE_CATALOGO === "0.2", "VERSIONE_CATALOGO = 0.2");

// 2. CHANGELOG
const ch = readFileSync("CHANGELOG.md", "utf8").split("\n");
const titoli = ch.filter((r) => r.startsWith("## "));
ok(titoli[0] === "## App 0.2.0 — 2026-12-09", "primo titolo del CHANGELOG = App 0.2.0 — 2026-12-09");
ok(!titoli.some((t) => /non rilasciato/i.test(t)), "nessuna sezione «Non rilasciato»");
const sez02 = ch.slice(ch.indexOf(titoli[0]) + 1, ch.indexOf(titoli[1])).join("\n");
ok(/catalogo dei metodi 0\.2/i.test(sez02), "CHANGELOG: catalogo 0.2 dichiarato");
ok(/R_pd/.test(sez02) && /invariat/i.test(sez02) && /bozza/.test(sez02), "CHANGELOG: R_pd invariata, in bozza");

// 3. README
const rd = readFileSync("README.md", "utf8");
const sezione = (titolo) => {
  const i = rd.indexOf(`## ${titolo}`); assert.ok(i >= 0, `README: sezione «${titolo}»`);
  const j = rd.indexOf("\n## ", i + 1); return rd.slice(i, j < 0 ? undefined : j);
};
const fa = sezione("Cosa fa la v0.2"), nonFa = sezione("Cosa non fa");
ok(!/N_SPT equivalente/.test(rd), "README senza «N_SPT equivalente»");
ok(fa.includes("N_SPT,eq") && fa.includes("energia teorica") && fa.includes("non è N60"), "README: N_SPT,eq riferito all'energia teorica, non N60");
ok(/σv0/.test(fa) && /u0/.test(fa) && /σ′v0/.test(fa), "README: tensioni verticali");
ok(/non rilevata/i.test(fa), "README: spunta «falda non rilevata»");

// 4. Voci del catalogo: bozza calcolabile → nominata come bozza in «Cosa fa»; disabilitate → in «Cosa non fa»
const nomi = { R_pd: "R_pd", beta: "β", N_SPT_eq: "N_SPT,eq", N60_E: "N60,E", N1_60_E: "(N1)60,E" };
for (const [id, v] of Object.entries(CATALOGO)) {
  if (v.stato_fonte === "bozza" && v.stato_uso === "calcolabile") {
    const riga = fa.split("\n").find((r) => r.includes(nomi[id] ?? id));
    ok(riga && /bozza/.test(riga), `README: ${id} indicata come bozza`);
  }
}
ok(nonFa.includes("N60") && nonFa.includes("(N1)60") && /correlazioni geotecniche/.test(nonFa), "README: N60, (N1)60 e correlazioni in «Cosa non fa»");
ok(nonFa.includes("NTC 2018, §6.2.2"), "README: nessun valore caratteristico (NTC 2018 §6.2.2)");

// 5. Decisione del 09/12/2026: R_pd resta in bozza, fuori dai documenti ufficiali
ok(CATALOGO.R_pd.stato_fonte === "bozza" && CATALOGO.R_pd.inclusione_documenti_ufficiali === "no", "R_pd in bozza, esclusa dai documenti ufficiali");

console.log(`ok chiusura v0.2.0: ${n} controlli`);
