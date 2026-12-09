// Supporto unico delle intestazioni N60 / (N1)60 (specifica approvata il 09/12/2026, claude/soilsite-n1-60e-specifica.md, §6).
import assert from "node:assert/strict";
import { AMMESSE_N60, intestazioniN60NonAmmesse } from "./supporto/intestazioni.mjs";

assert.deepEqual([...AMMESSE_N60], ["N60,E", "N60,E (bozza)", "(N1)60,E", "(N1)60,E (bozza)"]);
// ammesse, anche con spazi esterni; intestazioni senza N60 ignorate
assert.deepEqual(intestazioniN60NonAmmesse([...AMMESSE_N60, " N60,E (bozza) ", "N (colpi)", "C_N (bozza)",
  "N_SPT,eq (energia teorica, bozza)", "σ′v0 (kPa)", "R_pd (MPa) – bozza"]), []);
// vietate
const vietate = ["N60", "(N1)60", "N60 completo", "N60 (bozza)", "(N1)60 (bozza)", "N1_60", "N1,60", "N60,E completo",
  "(N1)60,E corretto", "N60,Ecs", "(N1)60cs", "N60,E (definitivo)"];
for (const h of vietate) assert.deepEqual(intestazioniN60NonAmmesse([h]), [h], h);
assert.deepEqual(intestazioniN60NonAmmesse(["N60,E (bozza)", "(N1)60", "N (colpi)"]), ["(N1)60"]);

console.log("ok intestazioni");
