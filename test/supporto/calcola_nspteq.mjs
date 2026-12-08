// Supporto al controllo indipendente: legge da stdin un elenco di prove e scrive N_SPT,eq di ogni lettura (null se non calcolato).
// La cartella dei moduli si può cambiare con SOILSITE_RADICE (usato per le prove di mutazione).
import { pathToFileURL } from "node:url";
import { join } from "node:path";
const radice = process.env.SOILSITE_RADICE ?? new URL("../../", import.meta.url).pathname;
const { nsptEqLetture } = await import(pathToFileURL(join(radice, "moduli/nspteq.js")).href);
let testo = "";
for await (const parte of process.stdin) testo += parte;
process.stdout.write(JSON.stringify(JSON.parse(testo).map((p) => nsptEqLetture(p).righe.map((r) => r.valore))));
