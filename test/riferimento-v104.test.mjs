// Non regressione (scheda 1.1 del 17/12/2026): senza scelte di comportamento, valori, motivi e avvisi per riga sono quelli della 1.0.4.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { uscite } from "./dati/casi-v104.mjs";

const attese = JSON.parse(readFileSync(new URL("./dati/riferimento-v104.json", import.meta.url), "utf8"));
const ora = await uscite(new URL("../", import.meta.url));
for (const [k, v] of Object.entries(attese)) assert.deepStrictEqual(ora[k], v, `differenza dalla 1.0.4: ${k}`);
assert.deepStrictEqual(Object.keys(ora), Object.keys(attese));
console.log(`ok riferimento v1.0.4 (${Object.keys(attese).length} gruppi di uscite)`);
