// B01: spunta del rivestimento (specifica approvata il 08/12/2026).
// Togliere la spunta mette Nr = 0 ma ricorda i valori per lettura; rimetterla li ripristina.
// Senza un valore ricordato Nr resta vuoto (null), mai 0 inventato, e il controllo lo segnala.
import assert from "node:assert/strict";
import { nuovaProva, valida } from "../modello/prova.js";
import { impostaRivestimento } from "../modello/letture.js";

const L = (z, N, Nr, stato = "valida") => ({ z_m: z, N, Nr, stato });
function prova() {
  const p = nuovaProva(); p.strumento.rivestimento_usato = true;
  p.letture = [L(0.2, 4, 2), L(0.4, 6, 5), L(0.6, 7, 0), L(0.8, null, null, "mancante")];
  return p;
}
const Nr = (p) => p.letture.map((r) => r.Nr);

// a. ciclo togli → rimetti: i valori tornano
let p = prova(), mem = new WeakMap();
assert.deepEqual(valida(p), []);
impostaRivestimento(p, false, mem);
assert.equal(p.strumento.rivestimento_usato, false);
assert.deepEqual(Nr(p), [0, 0, 0, null], "spunta tolta: Nr = 0 sulle valide");
assert.deepEqual(valida(p), [], "spunta tolta: dati validi");
impostaRivestimento(p, true, mem);
assert.equal(p.strumento.rivestimento_usato, true);
assert.deepEqual(Nr(p), [2, 5, 0, null], "spunta rimessa: Nr ripristinati, 0 misurato compreso");
assert.deepEqual(valida(p), []);

// b. prima attivazione (nessun valore ricordato): Nr vuoto e segnalato
p = nuovaProva(); p.letture = [L(0.2, 4, 0), L(0.4, 6, 0), L(0.6, null, null, "preforo")];
impostaRivestimento(p, true, new WeakMap());
assert.deepEqual(Nr(p), [null, null, null], "prima attivazione: Nr vuoto, non 0");
const e = valida(p);
assert.ok(e.includes("letture[0]: Nr da inserire (prova con rivestimento)"), e.join(" | "));
assert.ok(e.includes("letture[1]: Nr da inserire (prova con rivestimento)"));
assert.ok(!e.some((x) => x.startsWith("letture[2]")), "lettura non valida: nessun messaggio su Nr");

// c. memoria per lettura, non per indice: riga eliminata a spunta tolta
p = prova(); mem = new WeakMap();
impostaRivestimento(p, false, mem);
p.letture.splice(0, 1);
impostaRivestimento(p, true, mem);
assert.deepEqual(Nr(p), [5, 0, null], "ogni lettura riprende il proprio Nr");

// d. letture non valide restano con Nr null in entrambi i versi
p = prova(); mem = new WeakMap();
impostaRivestimento(p, false, mem); assert.equal(p.letture[3].Nr, null);
impostaRivestimento(p, true, mem); assert.equal(p.letture[3].Nr, null);

// e. un valore vuoto non viene ricordato come valore: togli → rimetti lo lascia vuoto
p = nuovaProva(); p.strumento.rivestimento_usato = true; p.letture = [L(0.2, 4, null)];
mem = new WeakMap();
impostaRivestimento(p, false, mem); assert.equal(p.letture[0].Nr, 0);
impostaRivestimento(p, true, mem); assert.equal(p.letture[0].Nr, null);

// f. Nr presente ma non valido resta segnalato come «non valido», non come «da inserire»
p = prova(); p.letture[0].Nr = 1.5;
assert.ok(valida(p).some((x) => x === "letture[0]: Nr non valido"));
console.log("ok letture (rivestimento)");

// ---------------------------------------------------------------------------------------------
// B02: cambio di stato (specifica approvata il 08/12/2026). Uscendo da «valida» N, Nr e assegnazione
// si ricordano per lettura; tornando a «valida» si ripristinano. Senza valore ricordato N è vuoto, mai 0.
import { impostaStato } from "../modello/letture.js";
const S = (id, da, a) => ({ id, z_da_m: da, z_a_m: a, natura: "", gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "" });

// g. valida → rifiuto → valida: N ripristinato, nessuno 0 inventato
p = nuovaProva(); p.letture = [L(0.2, 4, 0), L(0.4, 7, 0)]; mem = new WeakMap();
impostaStato(p, p.letture[1], "rifiuto", mem);
assert.deepEqual([p.letture[1].stato, p.letture[1].N, p.letture[1].Nr], ["rifiuto", null, null]);
assert.deepEqual(valida(p), []);
impostaStato(p, p.letture[1], "valida", mem);
assert.deepEqual([p.letture[1].N, p.letture[1].Nr], [7, 0], "N ripristinato; senza rivestimento Nr = 0");
assert.deepEqual(valida(p), []);

// h. passaggi fra stati non validi non perdono la memoria
impostaStato(p, p.letture[1], "mancante", mem); impostaStato(p, p.letture[1], "preforo", mem);
impostaStato(p, p.letture[1], "valida", mem); assert.equal(p.letture[1].N, 7);

// i. con rivestimento: Nr ripristinato
p = prova(); mem = new WeakMap();
impostaStato(p, p.letture[1], "mancante", mem); impostaStato(p, p.letture[1], "valida", mem);
assert.deepEqual([p.letture[1].N, p.letture[1].Nr], [6, 5]);

// j. memoria condivisa con la spunta: valida (Nr 5) → togli spunta → rifiuto → rimetti spunta → valida: Nr 5
p = prova(); mem = new WeakMap();
impostaRivestimento(p, false, mem); impostaStato(p, p.letture[1], "rifiuto", mem);
impostaRivestimento(p, true, mem); assert.equal(p.letture[1].Nr, null);
impostaStato(p, p.letture[1], "valida", mem); assert.deepEqual([p.letture[1].N, p.letture[1].Nr], [6, 5]);

// k. senza valore ricordato (preforo importato reso valido): N vuoto e segnalato; Nr vuoto con rivestimento
p = nuovaProva(); p.letture = [L(0.2, null, null, "preforo")];
impostaStato(p, p.letture[0], "valida", new WeakMap());
assert.deepEqual([p.letture[0].N, p.letture[0].Nr], [null, 0]);
assert.ok(valida(p).includes("letture[0]: N da inserire"), valida(p).join(" | "));
p = prova(); p.letture = [L(0.2, null, null, "preforo")];
impostaStato(p, p.letture[0], "valida", new WeakMap());
assert.deepEqual([p.letture[0].N, p.letture[0].Nr], [null, null]);

// l. assegnazione ripristinata se lo strato esiste ancora (o «esclusa»), altrimenti da scegliere
p = nuovaProva(); p.strati = [S("A", 0, 0.3), S("B", 0.3, 1)]; p.letture = [L(0.2, 3, 0), { ...L(0.4, 5, 0), assegnazione: "B" }];
mem = new WeakMap();
impostaStato(p, p.letture[1], "mancante", mem); assert.equal(p.letture[1].assegnazione, null);
impostaStato(p, p.letture[1], "valida", mem); assert.equal(p.letture[1].assegnazione, "B");
p.letture[1].assegnazione = "esclusa";
impostaStato(p, p.letture[1], "rifiuto", mem); impostaStato(p, p.letture[1], "valida", mem);
assert.equal(p.letture[1].assegnazione, "esclusa");
p.letture[1].assegnazione = "B";
impostaStato(p, p.letture[1], "rifiuto", mem); p.strati.pop(); impostaStato(p, p.letture[1], "valida", mem);
assert.equal(p.letture[1].assegnazione, null, "strato eliminato: assegnazione da scegliere");

// m. N presente ma non valido resta «non valido»
p = nuovaProva(); p.letture = [L(0.2, 2.5, 0)];
assert.ok(valida(p).includes("letture[0]: N non valido"));
console.log("ok letture (stato)");

// ---------------------------------------------------------------------------------------------
// B09: «aggiungi lettura» (specifica approvata il 08/12/2026): riga valida con N vuoto, mai 0 inventato.
import { nuovaLettura } from "../modello/letture.js";
p = nuovaProva(); p.strumento.passo_m = 0.3;
assert.deepEqual(nuovaLettura(p), { z_m: 0.3, N: null, Nr: 0, stato: "valida" }, "prima riga: z = passo");
p.letture = [L(0.3, 4, 0)];
assert.deepEqual(nuovaLettura(p), { z_m: 0.6, N: null, Nr: 0, stato: "valida" }, "z = ultima + passo");
p.strumento.rivestimento_usato = true; p.letture = [L(0.3, 4, 1)];
assert.deepEqual(nuovaLettura(p), { z_m: 0.6, N: null, Nr: null, stato: "valida" }, "con rivestimento Nr vuoto");
p = nuovaProva(); p.letture = [L(0.2, 4, 0)]; p.letture.push(nuovaLettura(p));
assert.ok(valida(p).includes("letture[1]: N da inserire"), valida(p).join(" | "));
console.log("ok letture (aggiungi)");
