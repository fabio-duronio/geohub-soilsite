// «Differenze attese rispetto ad altri programmi» (v1.0.4, scheda approvata il 16/12/2026, voce 3): testo bloccato,
// uguale in METODI.md e nel rapporto, senza nomi di programmi; convenzioni dimostrate su dati sintetici (nessun dato di rapporti reali).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { TITOLO_DIFFERENZE, INTRO_DIFFERENZE, DIFFERENZE_DP, DIFFERENZE_CPTM, sezioneDifferenze } from "../modello/differenze.js";
import { datiStampa } from "../modello/stampa.js";
import { nuovaProva } from "../modello/prova.js";
import { calcolaBeta, SPT_RIFERIMENTO } from "../moduli/beta.js";
import { rpdLetture, G } from "../moduli/rpd.js";
import { nsptEqLetture } from "../moduli/nspteq.js";
import { calcolaDescrittive } from "../modello/statistiche.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const vicino = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} contro ${b} (tolleranza ${tol})`);

// 1. Testo bloccato: impronta SHA-256 di titolo, introduzione e voci (cambiarlo richiede di aggiornare questa riga)
const impronta = createHash("sha256").update(JSON.stringify([TITOLO_DIFFERENZE, INTRO_DIFFERENZE, DIFFERENZE_DP, DIFFERENZE_CPTM])).digest("hex");
ok(impronta === "953a6a2aeb714da8d57d8959933b8221bfce0429ef2b9e281d3ad4a30899f54d", "testo delle differenze attese invariato: " + impronta);
ok(DIFFERENZE_DP.length === 10 && DIFFERENZE_CPTM.length === 7, "10 voci DP e 7 CPTM");
// voci richieste dalla scheda
const dp = DIFFERENZE_DP.join(" ");
for (const f of ["Pasqualini, 1983, Tav. 11.2", "0,75 m: con quel valore β aumenta dell'1,3 %", "non è N60", "Nessuna correzione di N in falda", "coefficiente di riduzione", "nessuna tabella con più autori",
  "Nessuna pressione ammissibile", "Nessun valore caratteristico", "C_N ≤ 1,7", "correla → aggrega", "Unità SI"]) ok(dp.includes(f), `voce DP «${f}»`);
const cp = DIFFERENZE_CPTM.join(" ");
for (const f of ["peso delle aste interne", "stessa quota di q_c", "non contata come zero", "limite tra due strati", "Fig. B-5"]) ok(cp.includes(f), `voce CPTM «${f}»`);

// 2. Nessun nome di programma o di ditta (regola del Progetto): solo convenzioni generiche
for (const t of [...DIFFERENZE_DP, ...DIFFERENZE_CPTM, INTRO_DIFFERENZE]) ok(!/software|Software|programma di calcolo|®|™|[Aa]ltri programmi usano/.test(t), "nessun nome di programma né affermazioni generali su «altri programmi»: " + t.slice(0, 40));

// 3. Uguale in METODI.md (DP e CPTM, testo identico) e nel rapporto
const met = readFileSync("METODI.md", "utf8");
ok(met.includes(`## ${TITOLO_DIFFERENZE}`) && met.includes(INTRO_DIFFERENZE), "METODI: titolo e introduzione");
for (const t of [...DIFFERENZE_DP, ...DIFFERENZE_CPTM]) ok(met.includes(t), "METODI contiene la voce: " + t.slice(0, 50));
const p = nuovaProva();
Object.assign(p.strumento, { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2, m_aste_per_m_kg_m: 6, lunghezza_aste_m: 1, m_incudine_guida_kg: 18 });
p.letture = [{ z_m: 0.2, N: 5, Nr: 0, stato: "valida" }, { z_m: 0.4, N: 6, Nr: 0, stato: "valida" }];
for (const parametri of [true, false]) {
  const s = datiStampa(p, { dataStampa: "16/12/2026", parametri }).sezioni.at(-1);
  ok(s.differenze && s.titolo === `${parametri ? 9 : 8}. ${TITOLO_DIFFERENZE}` && JSON.stringify(s.voci) === JSON.stringify(DIFFERENZE_DP), `DP: sezione in fondo (parametri ${parametri})`);
}
ok(JSON.stringify(sezioneDifferenze({ tipo_prova: "CPTM" }, 10).voci) === JSON.stringify(DIFFERENZE_CPTM), "CPTM: voci proprie");

// 4. Convenzioni dimostrate su dati sintetici (voci 1, 3 e 8 della DP)
// Voce 1 – β: con la SPT di riferimento dell'app (AGI 1977: 0,76 m, Ø 51 mm) e con una SPT alternativa (0,762 m, Ø 50,8 mm).
const dpsh = { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 20e-4, passo_m: 0.2 };
const bApp = calcolaBeta(dpsh).beta;
vicino(bApp, (63.5 * 0.75 / (20e-4 * 0.2)) / (63.5 * 0.76 / (Math.PI / 4 * 0.051 ** 2 * 0.3)), 1e-12, "β con SPT AGI 1977");
vicino(bApp, 1.512, 5e-4, "β DPSH-B 20 cm² (valore noto 1,512)");
const bAlt = (63.5 * 0.75 / (20e-4 * 0.2)) / (63.5 * 0.762 / (Math.PI / 4 * 0.0508 ** 2 * 0.3));
vicino(bAlt, 1.496, 5e-4, "β con SPT alternativa");
ok(bApp / bAlt - 1 > 0.009 && bApp / bAlt - 1 < 0.012, "scarto tipico dell'1 % tra le due SPT di riferimento");
ok(SPT_RIFERIMENTO.h_m === 0.76 && SPT_RIFERIMENTO.diametro_m === 0.051, "SPT di riferimento dell'app invariata");
// coefficiente fisso non ricalcolato dall'area della punta: 1,47 (tipico di una punta da 20,43 cm²) applicato a una punta da 20 cm²
vicino(1.512 / 1.47 - 1, 0.0286, 5e-4, "coefficiente fisso: scarto del 2,9 %");

// Voce 3 – R_pd: conteggio delle aste dell'app (n = ⌊z/L⌋ + 1) contro una prima giunzione a 0,40 m e poi una ogni metro.
const s = { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 20e-4, passo_m: 0.2, m_aste_per_m_kg_m: 6, lunghezza_aste_m: 1, m_incudine_guida_kg: 0.6 };
const zs = [0.2, 0.4, 0.6, 0.8, 1.0, 1.2, 1.4, 1.6, 1.8, 2.0];
const q = { strumento: s, strati: [], letture: zs.map((z) => ({ z_m: z, N: 10, Nr: 0, stato: "valida" })) };
const R = rpdLetture(q).righe;
const qd = (nAste) => 63.5 / (63.5 + 6 * nAste + 0.6) * 63.5 * G * 0.75 / (20e-4 * 0.2 / 10) / 1e6;
const altro = (z) => (z <= 0.4 + 1e-9 ? 1 : Math.ceil(z - 0.4 - 1e-9) + 1);
let uguali = 0, diversi = 0, max = 0;
R.forEach((r, i) => {
  const z = zs[i];
  ok(r.n_aste === Math.floor(z + 1e-9) + 1, `aste dell'app a z = ${z}`);
  vicino(r.qd / 1e6, qd(r.n_aste), 1e-9, `R_pd dell'app a z = ${z}`);
  const d = Math.abs(qd(altro(z)) / (r.qd / 1e6) - 1);
  if (altro(z) === r.n_aste) { uguali++; ok(d < 1e-12, `stesso conteggio, stesso valore a z = ${z}`); } else { diversi++; max = Math.max(max, d); }
});
ok(uguali === 6 && diversi === 4, `conteggi uguali ${uguali}, diversi ${diversi} (0,6–0,8 e 1,6–1,8 m)`);
ok(max > 0.05 && max < 0.10, "scarto locale tra il 5 e il 10 % nei primi metri: " + max);

// Voce 8 – valore per strato: media di N × coefficiente coincide con la media di N_SPT,eq (relazione lineare), a parità di β
const r8 = { strumento: dpsh, strati: [], letture: [3, 7, 4, 6, 5].map((N, i) => ({ z_m: 0.2 * (i + 1), N, Nr: 0, stato: "valida" })) };
const ns = nsptEqLetture(r8);
vicino(calcolaDescrittive(ns.righe.map((x) => x.valore)).media, 5 * ns.beta.beta, 1e-12, "media di N_SPT,eq = media di N × β");

console.log(`ok differenze (${n} controlli)`);
