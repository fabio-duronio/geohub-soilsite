// Formato della data della prova (v1.0.3, voce M5 dell'audit del 15/12/2026): avviso non bloccante, nessun effetto sui calcoli.
import assert from "node:assert/strict";
import { avvisoData, FORMATO_DATA } from "../modello/data.js";
import { nuovaProva, serializza, deserializza } from "../modello/prova.js";

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
// formati accettati
for (const t of ["2026-12-01", "29/01/2025", "1/2/2025", "01/02/2025", "29/02/2024", "  2026-12-01  ", "", "   "]) ok(avvisoData(t) === null, `accettata: «${t}»`);
ok(avvisoData(undefined) === null && avvisoData(null) === null, "non stringa/vuoto: nessun avviso");
// formati non riconosciuti
for (const t of ["dicembre 2026", "2026/12/01", "01-12-2026", "12/2026", "2026-1-1", "01.12.2026", "1/2/25", "oggi"]) {
  const a = avvisoData(t); ok(typeof a === "string" && a.includes("non riconosciuto") && a.includes(FORMATO_DATA), `formato non riconosciuto: «${t}»`);
}
// date non esistenti nel calendario
for (const t of ["31/04/2025", "29/02/2025", "29/02/2100", "01/13/2025", "2026-13-01", "2026-02-30", "00/01/2025", "2026-00-10"]) {
  const a = avvisoData(t); ok(typeof a === "string" && a.includes("non esistente"), `data inesistente: «${t}»`);
}
ok(avvisoData("29/02/2000") === null, "2000 è bisestile");
// il testo non viene modificato: il file salvato riporta la data come inserita
const p = nuovaProva(); p.data_prova = "29/01/2025";
ok(deserializza(serializza(p)).data_prova === "29/01/2025", "data conservata come inserita");
console.log("ok data:", n, "controlli");
