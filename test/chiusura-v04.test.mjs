// Chiusura della v0.4.0 (decisione del 10/12/2026: la v0.4 chiude con il solo Dr; specifica claude/soilsite-dr-specifica.md):
// versioni, CHANGELOG e README allineati a ciò che il codice fa; sostituisce test/chiusura-v03.test.mjs.
// R_pd, β, N_SPT,eq, C_N, N60,E, (N1)60,E e Dr in bozza; φ′, c_u ed E′ in bozza dalla v0.4.2 (claude/soilsite-v042-km1990-specifica.md);
// modulo edometrico M, N60 completo e (N1)60 disabilitati.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VERSIONE_APP, VERSIONE_CATALOGO } from "../modello/stampa.js";
import { CATALOGO } from "../catalogo/catalogo.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// 1. Versioni
ok(VERSIONE_APP === "0.4.2", "VERSIONE_APP = 0.4.2");
ok(VERSIONE_CATALOGO === "0.4", "VERSIONE_CATALOGO = 0.4");

// 2. CHANGELOG
const ch = readFileSync("CHANGELOG.md", "utf8").split("\n");
const titoli = ch.filter((r) => r.startsWith("## "));
ok(titoli[0] === "## App 0.4.2 — 2026-12-10", "primo titolo del CHANGELOG = App 0.4.2 — 2026-12-10");
ok(titoli[1] === "## App 0.4.1 — 2026-12-10", "secondo titolo del CHANGELOG = App 0.4.1 — 2026-12-10");
ok(titoli[2] === "## App 0.4.0 — 2026-12-10", "terzo titolo del CHANGELOG = App 0.4.0 — 2026-12-10");
ok(titoli[3] === "## App 0.3.0 — 2026-12-09", "quarto titolo del CHANGELOG = App 0.3.0 — 2026-12-09");
ok(!titoli.some((t) => /non rilasciato/i.test(t)), "nessuna sezione «Non rilasciato»");
// 0.4.2: φ′, c_u ed E′ in bozza da Kulhawy & Mayne (1990), EPRI EL-6800; M rinviato
const sez042 = ch.slice(ch.indexOf(titoli[0]) + 1, ch.indexOf(titoli[1])).join("\n");
for (const [voce, eq] of [["φ′", "eq. 4-11, p. 4-14"], ["c_u", "eq. 4-59, p. 4-53"], ["E′", "eq. 5-26a–c, pp. 5-17 e 5-18"]]) {
  const riga = sez042.split("\n").find((r) => r.startsWith(`- **${voce}**`));
  ok(riga && /bozza/.test(riga) && riga.includes(eq) && riga.includes("N60,E") && /non bloccant/.test(riga), `CHANGELOG 0.4.2: ${voce}`);
}
ok(sez042.includes("Kulhawy & Mayne (1990), EPRI EL-6800") && sez042.includes("101,3 kPa") && /catalogo dei metodi 0\.4/i.test(sez042)
  && sez042.includes("caso_E") && /modulo edometrico/.test(sez042) && /rinviat/i.test(sez042), "CHANGELOG 0.4.2: fonte, pa, caso_E, M rinviato");
// 0.4.1: correzioni senza nuove formule; rinvio di φ′, S_u e moduli alla v0.4.2 (decisione del 10/12/2026)
const sez041 = ch.slice(ch.indexOf(titoli[1]) + 1, ch.indexOf(titoli[2])).join("\n");
ok(/nessuna formula cambia/i.test(sez041) && /v0\.4\.2/.test(sez041) && /Dr > 100 %/.test(sez041) && /N = 0/.test(sez041), "CHANGELOG 0.4.1: correzioni, avvisi di Dr, rinvio alla v0.4.2");
const sez04 = ch.slice(ch.indexOf(titoli[2]) + 1, ch.indexOf(titoli[3])).join("\n");
ok(/catalogo dei metodi 0\.4/i.test(sez04), "CHANGELOG: catalogo 0.4 dichiarato");
const rigaDr = sez04.split("\n").find((r) => r.startsWith("- **Dr**"));
ok(rigaDr && /bozza/.test(rigaDr) && rigaDr.includes("Skempton 1986") && rigaDr.includes("A = 60")
  && rigaDr.includes("0,35–0,85") && rigaDr.includes("49–245 kPa") && /non bloccante/.test(rigaDr), "CHANGELOG: Dr in bozza, A = 60, avviso");
ok(/v0\.4\.1/.test(sez04) && /angolo di attrito/.test(sez04) && /resistenza non drenata/.test(sez04) && /moduli/.test(sez04), "CHANGELOG: rinvio alla v0.4.1");
ok(/Tab\. 7[^\n]*dati SPT reali/.test(sez04), "CHANGELOG: Tab. 7 solo con dati SPT reali");
ok(/R_pd/.test(sez04) && /invariat/i.test(sez04), "CHANGELOG: R_pd invariata, in bozza");

// 3. README
const rd = readFileSync("README.md", "utf8");
const sezione = (titolo) => {
  const i = rd.indexOf(`## ${titolo}`); assert.ok(i >= 0, `README: sezione «${titolo}»`);
  const j = rd.indexOf("\n## ", i + 1); return rd.slice(i, j < 0 ? undefined : j);
};
ok(rd.includes("**Stato: versione 0.4.2**"), "README: Stato versione 0.4.2");
const fa = sezione("Cosa fa la v0.4"), nonFa = sezione("Cosa non fa");
ok(!/non ancora rilasciato|in sviluppo verso/i.test(rd), "README: nessuna voce «non ancora rilasciato»");
ok(fa.includes("N_SPT,eq") && fa.includes("energia teorica") && fa.includes("non è N60"), "README: N_SPT,eq riferito all'energia teorica, non N60");
ok(fa.split("\n").some((r) => r.includes("β") && /convenzione C1/.test(r)), "README: β con convenzione C1");
ok(fa.includes("non è (N1)60") && fa.includes("C_B, C_S, C_R"), "README: (N1)60,E non è (N1)60");

// 4. Voci del catalogo: bozza calcolabile → nominata come bozza in «Cosa fa»; disabilitate → in «Cosa non fa»
const nomi = { R_pd: "R_pd", beta: "β", N_SPT_eq: "N_SPT,eq", C_N: "C_N", N60_E: "N60,E", N1_60_E: "(N1)60,E", I_D: "Dr =",
  phi: "φ′ =", S_u: "c_u =", E_ds: "E′ =" };
const bozze = Object.entries(CATALOGO).filter(([, v]) => v.stato_fonte === "bozza" && v.stato_uso === "calcolabile").map(([id]) => id);
ok(JSON.stringify(bozze.sort()) === JSON.stringify(Object.keys(nomi).sort()), "voci in bozza calcolabili: " + bozze);
for (const id of bozze) {
  const riga = fa.split("\n").find((r) => r.startsWith("- ") && r.includes(nomi[id]));
  ok(riga && /bozza/.test(riga), `README: ${id} indicata come bozza`);
}
ok(nonFa.includes("N60 completo") && nonFa.includes("(N1)60") && /modulo edometrico/.test(nonFa) && !/angolo di attrito/.test(nonFa),
  "README: N60 completo, (N1)60 e modulo edometrico in «Cosa non fa»");
ok(nonFa.includes("NTC 2018, §6.2.2"), "README: nessun valore caratteristico (NTC 2018 §6.2.2)");

// 5. Decisioni bloccate
ok(CATALOGO.R_pd.stato_fonte === "bozza" && CATALOGO.R_pd.inclusione_documenti_ufficiali === "no", "R_pd in bozza, esclusa dai documenti ufficiali");
for (const id of ["N60", "N1_60", "moduli"]) ok(CATALOGO[id].stato_uso === "disabilitata", `${id} disabilitata`);

for (const id of ["C_N", "N60_E", "N1_60_E", "I_D", "phi", "S_u", "E_ds"]) ok(CATALOGO[id].inclusione_documenti_ufficiali === "no", `${id} esclusa dai documenti ufficiali`);
console.log(`ok chiusura v0.4.2: ${n} controlli`);
