// Supporto al controllo indipendente di C_N: legge da stdin {prove, valori} e scrive, per ogni lettura e per ogni valore
// singolo, [valore | null, avviso presente, motivo presente]. Il valore "NaN" in `valori` diventa NaN.
// La cartella dei moduli si può cambiare con SOILSITE_RADICE (usato per le prove di mutazione).
import { pathToFileURL } from "node:url";
import { join } from "node:path";
const radice = process.env.SOILSITE_RADICE ?? new URL("../../", import.meta.url).pathname;
const { cnLetture, calcolaCN } = await import(pathToFileURL(join(radice, "moduli/cn.js")).href);
let testo = "";
for await (const parte of process.stdin) testo += parte;
const { prove, valori } = JSON.parse(testo);
const terna = (r) => [r.valore, r.avviso !== null, r.motivo !== null];
process.stdout.write(JSON.stringify({
  prove: prove.map((p) => cnLetture(p).righe.map(terna)),
  valori: valori.map((s) => terna(calcolaCN(s === "NaN" ? NaN : s))),
}));
