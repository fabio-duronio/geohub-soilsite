// Supporto al controllo indipendente: legge da stdin un elenco di prove e scrive codice e q_d (Pa) di ogni riga.
// La cartella dei moduli si può cambiare con SOILSITE_RADICE (usato per la prova di mutazione).
import { pathToFileURL } from "node:url";
import { join } from "node:path";
const radice = process.env.SOILSITE_RADICE ?? new URL("../../", import.meta.url).pathname;
const { rpdLetture } = await import(pathToFileURL(join(radice, "moduli/rpd.js")).href);
let testo = "";
for await (const parte of process.stdin) testo += parte;
process.stdout.write(JSON.stringify(JSON.parse(testo).map((p) => rpdLetture(p).righe.map((r) => [r.codice, r.qd]))));
