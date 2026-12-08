// Tratto unico delle letture (specifica approvata il 03/12/2026, claude/soilsite-tratto-specifica.md).
// Tratto di una lettura valida = [z della riga precedente, di qualunque stato; z]; prima riga: [0; z] o [fondo del preforo; z].
// Lo stesso tratto è usato da assegnazione, profilo, colonna «Tratto» della stampa e Δ di R_pd.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assegnaLetture, fmt } from "../modello/strati.js";
import { datiProfilo } from "../modello/profilo.js";
import { datiStampa } from "../modello/stampa.js";
import { rpdLetture } from "../moduli/rpd.js";
import { nuovaProva, valida } from "../modello/prova.js";

const DICHIARAZIONE = "Dopo un rifiuto, il conteggio successivo riparte dalla profondità registrata del rifiuto.";
const S = (id, da, a, natura = "") => ({ id, z_da_m: da, z_a_m: a, natura, gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "" });
const L = (z, N) => (N === "P" ? { z_m: z, N: null, Nr: null, stato: "preforo" }
  : N === "R" ? { z_m: z, N: null, Nr: null, stato: "rifiuto" }
  : N === null ? { z_m: z, N: null, Nr: null, stato: "mancante" } : { z_m: z, N, Nr: 0, stato: "valida" });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);
const tratto = (letture, strati = [S("1", 0, 10)]) => {
  const p = nuovaProva(); p.strumento.passo_m = 0.2; p.strati = strati; p.letture = letture;
  return assegnaLetture(p).righe;
};

// 1. casi della regola
let R = tratto([L(0.2, 3), L(0.4, 4)]);                               // prima riga senza preforo: [0; z]
close(R[0].z_inizio, 0); close(R[0].z_fine, 0.2);
R = tratto([L(0.2, "P"), L(0.4, "P"), L(0.6, 5)]);                    // dopo il preforo: [fondo del preforo; z]
close(R[2].z_inizio, 0.4);
R = tratto([L(0.8, 5), L(1.0, "R"), L(1.4, 9)]);                      // dopo un rifiuto: dalla profondità del rifiuto
close(R[2].z_inizio, 1.0); close(R[2].z_fine, 1.4);
R = tratto([L(1.4, 9), L(1.6, null), L(1.8, 11)]);                    // dopo una mancante: dalla sua profondità
close(R[2].z_inizio, 1.6);
R = tratto([L(0.2, null), L(0.4, 3)]);                                 // mancante come prima riga
close(R[1].z_inizio, 0.2);
R = tratto([L(0.2, "P"), L(0.4, null), L(0.6, 4)]);                   // preforo, poi mancante
close(R[2].z_inizio, 0.4);
// anomalie invariate: preforo più profondo della prima lettura valida; tratto di lunghezza nulla
R = tratto([L(0.4, 3), L(0.5, "P"), L(0.7, 4)]);
assert.equal(R[0].z_inizio, null); assert.equal(R[0].stato_assegnazione, "non_assegnata");
close(R[2].z_inizio, 0.5);                                            // la lettura successiva parte dal preforo
R = tratto([L(0.2, "P"), L(0.2, 3), L(0.4, 4)]);
close(R[1].z_inizio, 0.2); close(R[1].z_fine, 0.2); assert.equal(R[1].stato_assegnazione, "non_assegnata");
// esempio della decisione del 03/12: la lettura a 1,4 m dopo il rifiuto non è più a cavallo del limite a 1,0 m
R = tratto([L(0.2, "P"), L(0.4, 3), L(0.6, 4), L(0.8, 5), L(1.0, "R"), L(1.4, 9), L(1.6, null), L(1.8, 11)], [S("1", 0, 1.0), S("2", 1.0, 3.0)]);
assert.equal(R[5].stato_assegnazione, "assegnata"); assert.equal(R[5].strato, "2");
close(R[7].z_inizio, 1.6); assert.equal(R[7].strato, "2");

// 2. coerenza su prove casuali: un solo tratto in assegnazione, profilo, stampa e R_pd
let seme = 20261203; const rnd = () => (seme = (seme * 16807) % 2147483647) / 2147483647;
let righeValide = 0, calcolate = 0;
for (let k = 0; k < 500; k++) {
  const p = nuovaProva();
  Object.assign(p.strumento, { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, m_aste_per_m_kg_m: 6, lunghezza_aste_m: 1, m_incudine_guida_kg: 18,
    passo_m: rnd() < 0.5 ? null : 0.2 });
  let z = 0;
  for (let i = 0, n = 1 + Math.floor(rnd() * 25); i < n; i++) {
    z = Math.round((z + [0.1, 0.2, 0.2, 0.2, 0.4][Math.floor(rnd() * 5)]) * 1000) / 1000;
    const u = rnd(), st = i < 2 && u < 0.3 ? "P" : u < 0.1 ? "R" : u < 0.2 ? null : Math.floor(rnd() * 20);
    p.letture.push(L(z, st));
  }
  p.strati = [S("1", 0, 1.1), S("2", 1.1, 2.5), S("3", 3.0, 9.0)];
  assert.deepEqual(valida(p), []);
  const ass = assegnaLetture(p).righe, prof = datiProfilo(p), rpd = rpdLetture(p).righe;
  const tab = datiStampa(p, { dataStampa: "03/12/2026" }).sezioni[5].tabella, st = tab.righe;
  const kTratto = tab.intestazione.indexOf("Tratto (m)"); // dopo il Tratto vengono le tensioni (v0.2)
  const fondo = Math.max(0, ...p.letture.filter((r) => r.stato === "preforo").map((r) => r.z_m));
  p.letture.forEach((r, i) => {
    if (r.stato !== "valida") return;
    righeValide++;
    const a = ass[i];
    if (a.z_inizio !== null) close(a.z_inizio, i === 0 ? fondo : p.letture[i - 1].z_m);   // regola
    const g = prof.gradini.find((x) => x.indice === i);
    if (a.z_inizio !== null && a.z_fine - a.z_inizio > 1e-9) { close(g.z_inizio, a.z_inizio); close(g.z_fine, a.z_fine); } // profilo
    else assert.equal(g, undefined);
    const atteso = a.z_inizio === null ? "—" : a.z_fine - a.z_inizio <= 1e-9 ? "0,0" : `${fmt(a.z_inizio)}–${fmt(a.z_fine)}`;
    assert.equal(st[i][kTratto], atteso);                                                    // colonna «Tratto» in stampa
    if (rpd[i].Delta !== null) { close(rpd[i].Delta, a.z_fine - a.z_inizio); calcolate++; } // Δ di R_pd
  });
}
assert.ok(righeValide > 3000 && calcolate > 1000, `${righeValide} righe, ${calcolate} con Δ`);

// 3. dopo un rifiuto o una mancante il gradino non è contiguo (vuoto nel profilo, nessun raccordo)
const p = nuovaProva(); p.strumento.passo_m = 0.2; p.strati = [S("1", 0, 3)];
p.letture = [L(0.2, 3), L(0.4, "R"), L(0.6, 4), L(0.8, null), L(1.0, 5), L(1.2, 6)];
const g = datiProfilo(p).gradini;
assert.deepEqual(g.map((x) => [x.indice, x.z_inizio, x.contiguo]), [[0, 0, false], [2, 0.4, false], [4, 0.8, false], [5, 1.0, true]]);

// 4. dichiarazione sempre nei testi fissi: guida del profilo, «Letture» in stampa (e sezione 4), «Controlli»
const d = datiStampa(p, { dataStampa: "03/12/2026" });
assert.ok(d.sezioni[3].descrizione.includes(DICHIARAZIONE), "stampa, sezione 4");
assert.ok(d.sezioni[5].descrizione.includes(DICHIARAZIONE), "stampa, sezione 6");
assert.ok(d.sezioni[5].descrizione.includes("riga precedente, di qualunque stato"), "stampa, definizione del tratto");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sezione = (id) => html.slice(html.indexOf(`<section id="${id}"`), html.indexOf("</section>", html.indexOf(`<section id="${id}"`)));
assert.ok(sezione("s-profilo").includes(DICHIARAZIONE), "guida del profilo");
assert.ok(sezione("s-controlli").includes(DICHIARAZIONE), "sezione Controlli");
assert.ok(!html.includes("lettura valida precedente"), "nessun testo con la regola superata");
console.log(`ok tratto: ${righeValide} letture valide coerenti (${calcolate} con Δ di R_pd)`);
