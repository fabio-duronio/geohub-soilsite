// Supporto al controllo indipendente: legge da stdin un elenco di prove e scrive σv0, u0, σ′v0 (kPa) di ogni riga.
// La cartella dei moduli si può cambiare con SOILSITE_RADICE (usato per le prove di mutazione).
import { pathToFileURL } from "node:url";
import { join } from "node:path";
const radice = process.env.SOILSITE_RADICE ?? new URL("../../", import.meta.url).pathname;
const { tensioniLetture } = await import(pathToFileURL(join(radice, "moduli/tensioni.js")).href);
let testo = "";
for await (const parte of process.stdin) testo += parte;
process.stdout.write(JSON.stringify(JSON.parse(testo).map((p) => tensioniLetture(p).righe.map((r) => [r.sigma_v0, r.u0, r.sigma_v0_eff]))));
