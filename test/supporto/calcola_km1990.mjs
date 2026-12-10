// Supporto al controllo indipendente di φ′, c_u ed E′: legge da stdin un elenco di prove e scrive, per ogni lettura,
// [[φ′, avviso, motivo presente], [c_u, …], [E′, …]].
// La cartella dei moduli si può cambiare con SOILSITE_RADICE (usato per le prove di mutazione).
import { pathToFileURL } from "node:url";
import { join } from "node:path";
const radice = process.env.SOILSITE_RADICE ?? new URL("../../", import.meta.url).pathname;
const { phiLetture, cuLetture, eLetture } = await import(pathToFileURL(join(radice, "moduli/km1990.js")).href);
let testo = "";
for await (const parte of process.stdin) testo += parte;
const t = (r) => [r.valore, r.avviso, r.motivo !== null];
process.stdout.write(JSON.stringify(JSON.parse(testo).map((p) => {
  const a = phiLetture(p).righe, b = cuLetture(p).righe, c = eLetture(p).righe;
  return a.map((x, i) => [t(x), t(b[i]), t(c[i])]);
})));
