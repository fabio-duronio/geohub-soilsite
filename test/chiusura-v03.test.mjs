// Chiusura della v0.3.0 (specifica approvata il 09/12/2026, claude/soilsite-chiusura-v03-specifica.md):
// versioni, CHANGELOG e README allineati a ciò che il codice fa; sostituisce test/chiusura-v02.test.mjs.
// R_pd, β e N_SPT,eq restano in bozza; C_N, N60,E e (N1)60,E in bozza; N60 completo, (N1)60 e correlazioni alla v0.4.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VERSIONE_APP, VERSIONE_CATALOGO } from "../modello/stampa.js";
import { CATALOGO } from "../catalogo/catalogo.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// 1. Versioni
ok(VERSIONE_APP === "0.3.0", "VERSIONE_APP = 0.3.0");
ok(VERSIONE_CATALOGO === "0.3", "VERSIONE_CATALOGO = 0.3");

// 2. CHANGELOG
const ch = readFileSync("CHANGELOG.md", "utf8").split("\n");
const titoli = ch.filter((r) => r.startsWith("## "));
ok(titoli[0] === "## App 0.3.0 — 2026-12-09", "primo titolo del CHANGELOG = App 0.3.0 — 2026-12-09");
ok(titoli[1] === "## App 0.2.0 — 2026-12-09", "secondo titolo del CHANGELOG = App 0.2.0 — 2026-12-09");
ok(!titoli.some((t) => /non rilasciato/i.test(t)), "nessuna sezione «Non rilasciato»");
const sez03 = ch.slice(ch.indexOf(titoli[0]) + 1, ch.indexOf(titoli[1])).join("\n");
ok(/catalogo dei metodi 0\.3/i.test(sez03), "CHANGELOG: catalogo 0.3 dichiarato");
for (const nome of ["C_N", "N60,E", "(N1)60,E"]) {
  const riga = sez03.split("\n").find((r) => r.startsWith("- ") && r.includes(`**${nome}`));
  ok(riga && /bozza/.test(riga), `CHANGELOG: ${nome} in bozza`);
}
ok(/v0\.4/.test(sez03), "CHANGELOG: rinvio alla v0.4");
ok(/R_pd/.test(sez03) && /invariat/i.test(sez03) && /bozza/.test(sez03), "CHANGELOG: R_pd invariata, in bozza");
ok(!/non ancora rilasciato|in sviluppo verso/i.test(sez03), "CHANGELOG: nessuna voce «in sviluppo»");

// 3. README
const rd = readFileSync("README.md", "utf8");
const sezione = (titolo) => {
  const i = rd.indexOf(`## ${titolo}`); assert.ok(i >= 0, `README: sezione «${titolo}»`);
  const j = rd.indexOf("\n## ", i + 1); return rd.slice(i, j < 0 ? undefined : j);
};
ok(rd.includes("**Stato: versione 0.3.0**"), "README: Stato versione 0.3.0");
const fa = sezione("Cosa fa la v0.3"), nonFa = sezione("Cosa non fa");
ok(!/non ancora rilasciato|in sviluppo verso/i.test(rd), "README: nessuna voce «non ancora rilasciato»");
ok(fa.includes("N_SPT,eq") && fa.includes("energia teorica") && fa.includes("non è N60"), "README: N_SPT,eq riferito all'energia teorica, non N60");
ok(fa.split("\n").some((r) => r.includes("β") && /convenzione C1/.test(r)), "README: β con convenzione C1");
ok(fa.includes("non è (N1)60") && fa.includes("C_B, C_S, C_R"), "README: (N1)60,E non è (N1)60");

// 4. Voci del catalogo: bozza calcolabile → nominata come bozza in «Cosa fa»; disabilitate → in «Cosa non fa»
const nomi = { R_pd: "R_pd", beta: "β", N_SPT_eq: "N_SPT,eq", C_N: "C_N", N60_E: "N60,E", N1_60_E: "(N1)60,E" };
// voci della 0.3.0 pubblicata; le voci in bozza della v0.4 in corso (I_D) entrano nel README alla chiusura della v0.4.0
const bozze = Object.entries(CATALOGO).filter(([id, v]) => v.stato_fonte === "bozza" && v.stato_uso === "calcolabile" && id !== "I_D").map(([id]) => id);
ok(JSON.stringify(bozze.sort()) === JSON.stringify(Object.keys(nomi).sort()), "voci in bozza calcolabili: " + bozze);
for (const id of bozze) {
  const riga = fa.split("\n").find((r) => r.startsWith("- ") && r.includes(nomi[id]));
  ok(riga && /bozza/.test(riga), `README: ${id} indicata come bozza`);
}
ok(nonFa.includes("N60 completo") && nonFa.includes("(N1)60") && /correlazioni geotecniche/.test(nonFa) && /moduli/.test(nonFa),
  "README: N60 completo, (N1)60, correlazioni e moduli in «Cosa non fa»");
ok(/v0\.4/.test(nonFa), "README: rinvio alla v0.4");
ok(nonFa.includes("NTC 2018, §6.2.2"), "README: nessun valore caratteristico (NTC 2018 §6.2.2)");

// 5. Decisioni bloccate
ok(CATALOGO.R_pd.stato_fonte === "bozza" && CATALOGO.R_pd.inclusione_documenti_ufficiali === "no", "R_pd in bozza, esclusa dai documenti ufficiali");
for (const id of ["N60", "N1_60", "phi", "S_u", "moduli"]) ok(CATALOGO[id].stato_uso === "disabilitata", `${id} disabilitata`);
// v0.4 in corso: Dr (I_D) in bozza dal 10/12/2026 (claude/soilsite-dr-specifica.md); README e CHANGELOG si aggiornano alla chiusura della v0.4.0
ok(CATALOGO.I_D.stato_fonte === "bozza" && CATALOGO.I_D.stato_uso === "calcolabile", "I_D in bozza (v0.4)");
for (const id of ["C_N", "N60_E", "N1_60_E"]) ok(CATALOGO[id].inclusione_documenti_ufficiali === "no", `${id} esclusa dai documenti ufficiali`);

console.log(`ok chiusura v0.3.0: ${n} controlli`);
