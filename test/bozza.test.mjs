// B03: bozza locale del lavoro in corso (specifica del 08/12/2026).
// La bozza contiene la prova (soli input, anche incompleta o con errori), l'ora e se coincide con l'ultimo file salvato.
import assert from "node:assert/strict";
import { nuovaProva, serializza } from "../modello/prova.js";
import { scriviBozza, leggiBozza, eVuota } from "../modello/bozza.js";

const p = nuovaProva(); p.id = "DP1"; p.letture = [{ z_m: 0.2, N: null, Nr: 0, stato: "valida" }]; // incompleta: N da inserire
const ora = new Date("2026-12-08T10:15:00Z");
const t = scriviBozza(p, false, ora);
const b = leggiBozza(t);
assert.deepEqual(b.prova, p, "prova incompleta ripristinata identica");
assert.equal(b.salvata, false); assert.equal(b.ora, "2026-12-08T10:15:00.000Z");
assert.equal(leggiBozza(scriviBozza(p, true, ora)).salvata, true);
assert.ok(!/"N60"|"R_pd"/.test(t), "nessun risultato nella bozza");
assert.equal(serializza(b.prova), serializza(p));

// bozze illeggibili o di struttura diversa: ignorate (null), mai eccezioni
for (const x of [null, "", "{", "[]", "42", JSON.stringify({ prova: {} }), JSON.stringify({ versione_bozza: 1, prova: { ...p, versione_schema: 99 } }),
  JSON.stringify({ versione_bozza: 1, prova: { ...p, letture: "x" } }), JSON.stringify({ versione_bozza: 1, prova: { ...p, letture: [null] } }),
  JSON.stringify({ versione_bozza: 1, prova: { ...p, strumento: null } }), JSON.stringify({ versione_bozza: 1, prova: { ...p, falda: [] } })])
  assert.equal(leggiBozza(x), null, String(x).slice(0, 60));

// prova vuota: nessun ripristino da segnalare
assert.ok(eVuota(nuovaProva())); assert.ok(!eVuota(p));
console.log("ok bozza");
