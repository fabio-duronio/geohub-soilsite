// Supporto al controllo indipendente della CPTM: legge da stdin un elenco di prove e scrive, per ciascuna,
// { righe: [[qc_kPa, fs_kPa, rf, strato|null, stato_assegnazione]], stat: { id: {qc:[n,media,mediana,s,min,max], fs:[…], rf:[…]} } }.
// La cartella dei moduli si può cambiare con SOILSITE_RADICE (usato per le prove di mutazione).
import { pathToFileURL } from "node:url";
import { join } from "node:path";
const radice = process.env.SOILSITE_RADICE ?? new URL("../../", import.meta.url).pathname;
const { righeCptm, statisticheCptm } = await import(pathToFileURL(join(radice, "modello/cptm.js")).href);
let testo = "";
for await (const parte of process.stdin) testo += parte;
const v = (x) => [x.n, x.media, x.mediana, x.s, x.min, x.max];
process.stdout.write(JSON.stringify(JSON.parse(testo).map((p) => ({
  righe: righeCptm(p).map((r) => [r.qc_kPa, r.fs_kPa, r.rf, r.strato ?? null, r.assegnazione_stato]),
  stat: Object.fromEntries(statisticheCptm(p).map((s) => [s.id, { qc: v(s.qc), fs: v(s.fs), rf: v(s.rf) }])),
}))));
