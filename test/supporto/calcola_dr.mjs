// Supporto al controllo indipendente di Dr: legge da stdin un elenco di prove e scrive, per ogni lettura,
// [valore | null, avviso | null, motivo | null] (v1.0.2: il testo del motivo, per contare N = 0).
// La cartella dei moduli si può cambiare con SOILSITE_RADICE (usato per le prove di mutazione).
import { pathToFileURL } from "node:url";
import { join } from "node:path";
const radice = process.env.SOILSITE_RADICE ?? new URL("../../", import.meta.url).pathname;
const { drLetture } = await import(pathToFileURL(join(radice, "moduli/dr.js")).href);
let testo = "";
for await (const parte of process.stdin) testo += parte;
process.stdout.write(JSON.stringify(JSON.parse(testo).map((p) =>
  drLetture(p).righe.map((r) => [r.valore, r.avviso, r.motivo]))));
