// Coerenza della versione al rilascio (PR di chiusura della v0.1.0, 08/12/2026):
// versione senza «sviluppo», sezione nel CHANGELOG (stessa regola di pubblica.yml), sottotitolo e README allineati.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VERSIONE_APP, VERSIONE_CATALOGO } from "../modello/stampa.js";

assert.match(VERSIONE_APP, /^\d+\.\d+\.\d+$/, "VERSIONE_APP senza suffissi");
assert.match(VERSIONE_CATALOGO, /^\d+\.\d+$/, "VERSIONE_CATALOGO senza suffissi");
const ch = readFileSync("CHANGELOG.md", "utf8");
assert.ok(ch.split("\n").some((r) => r.startsWith("## ") && r.split(/\s+/).includes(VERSIONE_APP)), "sezione della versione nel CHANGELOG");
const html = readFileSync("index.html", "utf8");
assert.ok(html.includes(`versione ${VERSIONE_APP}<`), "sottotitolo con la versione");
assert.ok(!/sviluppo/i.test(html), "index.html senza «sviluppo»");
const rd = readFileSync("README.md", "utf8");
assert.ok(rd.includes(`versione ${VERSIONE_APP}`) && !/versione di sviluppo/i.test(rd), "README allineato");
console.log("ok rilascio:", VERSIONE_APP);
