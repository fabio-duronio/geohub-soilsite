// Supporto al controllo indipendente di N60,E: legge da stdin un elenco di prove e scrive, per ogni lettura,
// [valore | null, motivo presente]. In strumento.E_R_percento il valore "NaN" diventa NaN.
// La cartella dei moduli si può cambiare con SOILSITE_RADICE (usato per le prove di mutazione).
import { pathToFileURL } from "node:url";
import { join } from "node:path";
const radice = process.env.SOILSITE_RADICE ?? new URL("../../", import.meta.url).pathname;
const { n60eLetture } = await import(pathToFileURL(join(radice, "moduli/n60e.js")).href);
let testo = "";
for await (const parte of process.stdin) testo += parte;
const prove = JSON.parse(testo);
for (const p of prove) if (p.strumento.E_R_percento === "NaN") p.strumento.E_R_percento = NaN;
process.stdout.write(JSON.stringify(prove.map((p) => n60eLetture(p).righe.map((r) => [r.valore, r.motivo !== null]))));
