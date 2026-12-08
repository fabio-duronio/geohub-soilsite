// Supporto al controllo indipendente: legge da stdin un elenco di strumenti e scrive β di ciascuno (null se non calcolata).
// La cartella dei moduli si può cambiare con SOILSITE_RADICE (usato per le prove di mutazione).
import { pathToFileURL } from "node:url";
import { join } from "node:path";
const radice = process.env.SOILSITE_RADICE ?? new URL("../../", import.meta.url).pathname;
const { calcolaBeta } = await import(pathToFileURL(join(radice, "moduli/beta.js")).href);
let testo = "";
for await (const parte of process.stdin) testo += parte;
process.stdout.write(JSON.stringify(JSON.parse(testo).map((s) => calcolaBeta(s).beta)));
