// Supporto al controllo indipendente di (N1)60,E: legge da stdin un elenco di prove e scrive, per ogni lettura,
// [valore | null, avviso presente, motivo presente].
// La cartella dei moduli si può cambiare con SOILSITE_RADICE (usato per le prove di mutazione).
import { pathToFileURL } from "node:url";
import { join } from "node:path";
const radice = process.env.SOILSITE_RADICE ?? new URL("../../", import.meta.url).pathname;
const { n160eLetture } = await import(pathToFileURL(join(radice, "moduli/n160e.js")).href);
let testo = "";
for await (const parte of process.stdin) testo += parte;
process.stdout.write(JSON.stringify(JSON.parse(testo).map((p) =>
  n160eLetture(p).righe.map((r) => [r.valore, r.avviso !== null, r.motivo !== null]))));
