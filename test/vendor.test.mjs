// Chart.js incluso nel repository: stessa versione e stessa impronta del file usato in LiquiSite.
// Impronta di riferimento: docs/sviluppo.md di geohub-liquisite (main 9629e8e), ricalcolata sul file il 02/12/2026.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";

const SHA256_LIQUISITE = "fed6a739f8d0f0687174de6cd14745fc0fc7809144ab113d22908a26bf0d7fea";
const f = new URL("../vendor/chart.js/chart.umd.js", import.meta.url);
const b = readFileSync(f);
assert.equal(createHash("sha256").update(b).digest("hex"), SHA256_LIQUISITE, "impronta di chart.umd.js diversa da LiquiSite");
assert.ok(b.subarray(0, 200).toString().includes("Chart.js v4.4.4"), "versione 4.4.4 nell'intestazione");
assert.ok(existsSync(new URL("../vendor/chart.js/LICENSE.md", import.meta.url)), "licenza MIT inclusa");
assert.ok(readFileSync(new URL("../index.html", import.meta.url), "utf8").includes('src="vendor/chart.js/chart.umd.js?v=4.4.4"'), "caricato da index.html");
console.log("ok vendor: Chart.js 4.4.4, SHA-256 identica a LiquiSite");
