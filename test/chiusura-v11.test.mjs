// Chiusura della v1.1 (scheda del 17/12/2026) e della v1.0.x (scheda SoilSite 1.0 del 15/12/2026; scheda 1.0.4 del 16/12/2026: stati promossi).
// Sostituisce test/chiusura-v05.test.mjs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VERSIONE_APP, VERSIONE_CATALOGO } from "../modello/stampa.js";
import { CATALOGO, STATI_FONTE } from "../catalogo/catalogo.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
ok(VERSIONE_APP === "1.1.1", "VERSIONE_APP = 1.1.1");
ok(VERSIONE_CATALOGO === "1.1", "VERSIONE_CATALOGO = 1.1");

const ch = readFileSync("CHANGELOG.md", "utf8").split("\n");
const titoli = ch.filter((r) => r.startsWith("## "));
ok(titoli[0] === "## App 1.1.1 — 2026-12-17", "CHANGELOG: 1.1.1 in testa");
titoli.shift();
ok(titoli[0] === "## App 1.1.0 — 2026-12-17", "CHANGELOG: 1.1.0 subito dopo");
titoli.shift();
ok(titoli[0] === "## App 1.0.4 — 2026-12-16", "CHANGELOG: 1.0.4 subito dopo");
const s104 = ch.slice(ch.indexOf(titoli[0]), ch.indexOf(titoli[1])).join("\n");
for (const f of ["calcolabile con avvertenza", "Tav. 11.2, nota (**), p. 82", "Differenze attese", "CSV", "Nessuna formula e nessun valore"]) ok(s104.includes(f), `CHANGELOG 1.0.4 contiene «${f}»`);
titoli.shift();
ok(titoli[0] === "## App 1.0.3 — 2026-12-16", "CHANGELOG: 1.0.3 subito dopo");
titoli.shift();
ok(titoli[0] === "## App 1.0.2 — 2026-12-15", "CHANGELOG: 1.0.2 subito dopo");
titoli.shift();
ok(titoli[0] === "## App 1.0.1 — 2026-12-15" && titoli[1] === "## App 1.0.0 — 2026-12-15", "CHANGELOG: 1.0.1 e 1.0.0");
ok(titoli[2] === "## App 0.5.2 — 2026-12-14", "quarto titolo = App 0.5.2");
const s101 = ch.slice(ch.indexOf(titoli[0]), ch.indexOf(titoli[1])).join("\n");
ok(/Solo impaginazione/.test(s101) && /nessun valore/.test(s101), "CHANGELOG 1.0.1: solo impaginazione");
const s10 = ch.slice(ch.indexOf(titoli[1]), ch.indexOf(titoli[2])).join("\n");
for (const f of ["Fig. B-5", "eq. 2-21c", "Fig. 4-17", "Fig. 5-16", "eq. 6-14", "eq. 6-13", "Fig. 6-9", "genesi", "Includi i parametri stimati", "0.5.2 restano validi", "bozza"])
  ok(s10.includes(f), `CHANGELOG 1.0.0 contiene «${f}»`);
ok(!titoli.some((t) => /non rilasciato/i.test(t)), "nessuna sezione «Non rilasciato»");

const met = readFileSync("METODI.md", "utf8");
ok(/## Cosa fa la v1\.0/.test(met) && /## Cosa non fa/.test(met) && /## Novità della v1\.0\.4/.test(met) && /calcolabili con avvertenza/.test(met), "METODI: v1.0.4, cosa non fa, stati promossi");
ok(/solo\*\* per Dr, φ′ e M delle sabbie/.test(met), "METODI: conversione solo per Dr, φ′ e M delle sabbie");
const rdm = readFileSync("README.md", "utf8");
ok(rdm.includes("](METODI.md)") && rdm.includes("https://fabio-duronio.github.io/geohub-soilsite/") && /NTC 2018, §6\.2\.2/.test(rdm), "README: collegamenti e dicitura");
ok(!/Retini in nero per scelta/.test(rdm), "README: retini colorati");
ok(/sabbia limosa/.test(rdm) && /richiede α/.test(rdm) && /sabbia limosa/.test(s10) && /richiede α/.test(s10), "README e CHANGELOG: limite A5 dichiarato");
ok(/discontinuità di α/.test(s10) && /1 < OCR ≤ 1,5/.test(s10), "CHANGELOG: scelta discreta NC/OC e avviso");

for (const id of ["qc", "fs", "Rf"]) ok(CATALOGO[id]?.stato_uso === "calcolabile", `catalogo: ${id} calcolabile`);
for (const id of ["I_D", "phi", "S_u", "E_ds", "moduli", "Su_cpt", "Dr_cpt", "phi_cpt", "M_cpt"])
  ok(CATALOGO[id]?.stato_fonte === "calcolabile_con_avvertenza" && CATALOGO[id]?.stato_uso === "calcolabile" && CATALOGO[id].inclusione_documenti_ufficiali === "si", `catalogo: ${id} calcolabile con avvertenza, nel rapporto`);
ok(CATALOGO.E_cpt?.stato_uso === "disabilitata", "catalogo: E_cpt disabilitato");
ok(CATALOGO.R_pd?.inclusione_documenti_ufficiali === "si" && CATALOGO.R_pd.stato_fonte === "calcolabile_con_avvertenza", "catalogo: R_pd nel rapporto (v1.0.4)");
for (const id of ["beta", "N_SPT_eq"]) ok(CATALOGO[id]?.stato_fonte === "calcolabile_con_avvertenza" && CATALOGO[id].fonte.includes("Tav. 11.2") && CATALOGO[id].fonte.includes("AGI 1977"), `catalogo: ${id} calcolabile con avvertenza, Pasqualini 1983 e SPT AGI 1977`);
ok(!("metodo_ricostruito" in STATI_FONTE), "nessun quarto stato");
// f(PI) dichiarata come lettura della figura (decisione del 15/12/2026)
const FR = "valori letti dalla Fig. 6-9, precisione ±0,05 (±0,1 vicino a PI 15)";
ok(met.includes(FR) && CATALOGO.moduli.nota_f.startsWith(FR) && /PI 30, 40, 45 e 55/.test(met) && /PI 30, 40, 45 e 55/.test(CATALOGO.moduli.nota_f), "f(PI): precisione e punti interpolati in METODI e catalogo");
ok(s10.includes("4,6 % a PI 17,5") && s10.includes("4,74 MPa"), "CHANGELOG: tabella di f cambiata e nuovo caso di controllo");
// retini con blocchi colorati per genesi (audit, voce 7)
const { coloreRetino, COLORI_GENESI } = await import("../modello/genesi.js");
for (const r of ["B", "AB/BA", "BG/GB"]) for (const g of ["fluviale", "lacustre", "marino"])
  ok(coloreRetino(r, g).colore === COLORI_GENESI[g] && !coloreRetino(r, g).mancante, `${r} ${g} colorato`);
for (const r of ["B", "AB/BA", "BG/GB"]) ok(coloreRetino(r, "eolico").mancante, `${r} eolico: assente nella libreria, nero`);
// N5 e N6 (secondo audit)
ok(readFileSync("NOTICE", "utf8").includes("Liao S.S.C., Whitman R.V. (1986)"), "NOTICE: Liao & Whitman (1986)");
const { AVVISO_B5 } = await import("../moduli/cptm-sabbie.js");
ok(AVVISO_B5(400).includes("(Kulhawy & Mayne 1990, Fig. B-5)"), "avviso B-5 con gli autori");
// v1.0.2 (N1–N3): citazioni dell'edizione consultata; nessuna citazione non verificata fuori dalla cronologia del CHANGELOG
const { execSync } = await import("node:child_process");
const vecchie = execSync("git ls-files --cached --others --exclude-standard", { encoding: "utf8" }).split("\n").filter((f) => /\.(js|mjs|py|md|html)$|^NOTICE$/.test(f) && f !== "CHANGELOG.md" && !f.startsWith("vendor/") && f !== "test/chiusura-v11.test.mjs")
  .filter((f) => /p\. 29\b|p\. 300\b|§5\.11|ed\. 2005|A1:2011[^ ]|\+A1|127\(4\), p\.|Youd & Idriss|3\.11, p\. 5/.test(readFileSync(f, "utf8")));
ok(vecchie.length === 0, "citazioni non verificate ancora presenti in: " + vecchie.join(", "));
for (const t of [met, readFileSync("NOTICE", "utf8"), ch.join("\n")])
  ok(t.replace(/\s+/g, " ").includes("A1:2011 non consultato; nessun valore di calcolo o riferimento di test della release dipende dall'emendamento"), "nota sull'A1:2011");
// v1.1: tabella riassuntiva di METODI allineata al catalogo (voci, stato, presenza in stampa)
const tab = met.slice(met.indexOf("## Tabella riassuntiva"), met.indexOf("## Novità della v1.0.4"));
const viste = new Set();
for (const riga of tab.split("\n").filter((r) => r.startsWith("| ") && r.includes("(`"))) {
  const c = riga.slice(2, -2).split(" | "), id = riga.match(/\(`(\w+)`\)/)[1], v = CATALOGO[id];
  viste.add(id);
  ok(c.length === 5 && v, `METODI: riga di «${id}»`);
  ok(c[3] === (v.stato_uso === "disabilitata" ? `${STATI_FONTE[v.stato_fonte]}, disabilitata` : STATI_FONTE[v.stato_fonte]), `METODI: stato di «${id}»`);
  ok(c[4].startsWith("sì") === (v.inclusione_documenti_ufficiali === "si"), `METODI: stampa di «${id}»`);
}
for (const id of Object.keys(CATALOGO)) ok(viste.has(id), `METODI: manca «${id}»`);
console.log(`ok chiusura v1.1 (${n} controlli)`);
