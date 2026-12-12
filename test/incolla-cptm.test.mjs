// Importazione CPTM da testo incollato (Excel) o CSV, v0.5.0: colonne fisse z, q_c, f_s; unità dichiarata nella prova.
import assert from "node:assert/strict";
import { leggiLettureCptm } from "../importa/incolla-cptm.js";
import { nuovaProvaCptm, validaCptm } from "../modello/cptm.js";

const p = nuovaProvaCptm(); p.strumento.unita = "MPa";
const ok = (r) => assert.deepEqual(r.errori, [], JSON.stringify(r.errori));
const errRiga = (r, riga, testo) => assert.ok(r.errori.some((e) => e.riga === riga && e.messaggio.includes(testo)), JSON.stringify(r.errori));

let r = leggiLettureCptm("z\tqc\tfs\n0,2\t1,5\t0,03\n0,4\t2.5\t\n0,6\tP\t\n0,8\tR\t\n1,0\t\t\n", p);
ok(r); assert.equal(r.intestazione, true);
assert.deepEqual(r.letture, [
  { z_m: 0.2, qc: 1.5, fs: 0.03, stato: "valida", assegnazione: null },
  { z_m: 0.4, qc: 2.5, fs: null, stato: "valida", assegnazione: null },
  { z_m: 0.6, qc: null, fs: null, stato: "preforo", assegnazione: null },
  { z_m: 0.8, qc: null, fs: null, stato: "rifiuto", assegnazione: null },
  { z_m: 1.0, qc: null, fs: null, stato: "mancante", assegnazione: null },
]);
const q = structuredClone(p); q.letture = r.letture; assert.deepEqual(validaCptm(q), [], "le letture importate superano il controllo del modello");
// «;», fine riga Windows, BOM; due colonne (senza f_s) ammesse
r = leggiLettureCptm("﻿0,2;1000\r\n0,4;2000;40\r\n", p); ok(r); assert.equal(r.letture[0].fs, null); assert.equal(r.letture[1].fs, 40);
// separatore «,» rifiutato
r = leggiLettureCptm("0.2,3,1\n", p); assert.equal(r.letture.length, 0); assert.ok(r.errori[0].messaggio.includes("«;»"));
// errori con numero di riga del testo
r = leggiLettureCptm("z\tqc\tfs\n0,2\t-1\t0\n0,4\tx\t0\n0,6\t5\t-2\nabc\t1\t1\n0,7\t1\t1\t9\n", p);
errRiga(r, 2, "q_c"); errRiga(r, 3, "q_c"); errRiga(r, 4, "f_s"); errRiga(r, 5, "profondità"); errRiga(r, 6, "colonne");
assert.equal(r.letture.length, 0);
r = leggiLettureCptm("0,4\t1\t1\n0,3\t1\t1\n", p); errRiga(r, 2, "non crescente");
// P/R con f_s compilata = errore; testo vuoto = errore; valori così come sono (nessun arrotondamento)
r = leggiLettureCptm("0,2\tP\t3\n", p); errRiga(r, 1, "f_s");
r = leggiLettureCptm("  \n", p); assert.ok(r.errori.length && r.letture.length === 0);
r = leggiLettureCptm("0,125\t1,234567\t0,0123\n", p); ok(r); assert.equal(r.letture[0].z_m, 0.125); assert.equal(r.letture[0].qc, 1.234567);
console.log("ok incolla-cptm");
