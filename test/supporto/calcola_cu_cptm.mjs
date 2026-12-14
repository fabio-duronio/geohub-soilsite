// Supporto al controllo indipendente di c_u da CPTM (v0.5.2): legge da stdin un elenco di prove e scrive, per ciascuna,
// { righe: [[σv0, c_u, c_u con N_k,max]], stat: { id: [n, media, mediana, s, min, max, c_u dalle mediane] } }.
// La cartella dei moduli si può cambiare con SOILSITE_RADICE (usato per le prove di mutazione).
import { pathToFileURL } from "node:url";
import { join } from "node:path";
const radice = process.env.SOILSITE_RADICE ?? new URL("../../", import.meta.url).pathname;
const { cuCptmLetture, statisticheCuCptm } = await import(pathToFileURL(join(radice, "moduli/cu-cptm.js")).href);
let testo = "";
for await (const parte of process.stdin) testo += parte;
const nn = (x) => (typeof x === "number" && Number.isFinite(x) ? x : x === null ? null : "NaN");
process.stdout.write(JSON.stringify(JSON.parse(testo).map((p) => ({
  righe: cuCptmLetture(p).righe.map((r) => [nn(r.sigma_v0), nn(r.cu), nn(r.cu_nkmax)]),
  stat: Object.fromEntries(statisticheCuCptm(p).map((s) => [s.id, [s.cu.n, s.cu.media, s.cu.mediana, s.cu.s, s.cu.min, s.cu.max, nn(s.cu_da_mediane)]])),
}))));
