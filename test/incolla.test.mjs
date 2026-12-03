import assert from "node:assert/strict";
import { leggiLetture } from "../importa/incolla.js";
import { nuovaProva, valida } from "../modello/prova.js";

const p = nuovaProva();
const pr = structuredClone(p); pr.strumento.rivestimento_usato = true;
const ok = (r) => assert.deepEqual(r.errori, [], JSON.stringify(r.errori));
const errRiga = (r, riga, testo) => assert.ok(r.errori.some((e) => e.riga === riga && e.messaggio.includes(testo)), JSON.stringify(r.errori));

// 1–3. incolla da Excel (tabulatore), virgola o punto decimale, intestazione saltata
let r = leggiLetture("Profondità\tN\n0,2\tP\n0.4\t3\n0,6\t\n0,8\tR\n1,0\t12\n", p);
ok(r); assert.equal(r.intestazione, true);
assert.deepEqual(r.letture, [
  { z_m: 0.2, N: null, Nr: null, stato: "preforo" },
  { z_m: 0.4, N: 3, Nr: 0, stato: "valida" },
  { z_m: 0.6, N: null, Nr: null, stato: "mancante" },
  { z_m: 0.8, N: null, Nr: null, stato: "rifiuto" },
  { z_m: 1.0, N: 12, Nr: 0, stato: "valida" },
]);
// le letture importate superano il controllo del modello
const q = structuredClone(p); q.letture = r.letture; assert.deepEqual(valida(q), []);

// CSV con «;», fine riga Windows, BOM, parole intere per gli stati
r = leggiLetture("\uFEFF0,3;preforo\r\n0,6;Rifiuto\r\n0,9;7\r\n", p);
ok(r); assert.equal(r.intestazione, false);
assert.deepEqual(r.letture.map((x) => x.stato), ["preforo", "rifiuto", "valida"]);

// 2. separatore «,» rifiutato con indicazione
r = leggiLetture("0.2,3\n0.4,5\n", p);
assert.equal(r.letture.length, 0); assert.ok(r.errori[0].messaggio.includes("«;»"));

// 4. colonne: tre colonne senza rivestimento = errore; con rivestimento Nr letto
r = leggiLetture("0,2\t3\t1\n", p); errRiga(r, 1, "colonne");
r = leggiLetture("z\tNp\tNr\n0,3\t4\t2\n0,6\tP\t\n0,9\t6\t0\n", pr);
ok(r); assert.deepEqual(r.letture, [
  { z_m: 0.3, N: 4, Nr: 2, stato: "valida" },
  { z_m: 0.6, N: null, Nr: null, stato: "preforo" },
  { z_m: 0.9, N: 6, Nr: 0, stato: "valida" },
]);
r = leggiLetture("0,3\t4\n", pr); errRiga(r, 1, "colonne");
r = leggiLetture("0,3\t4\t\n", pr); errRiga(r, 1, "Nr");
r = leggiLetture("0,3\tR\t5\n", pr); errRiga(r, 1, "Nr");
r = leggiLetture("0,3\t\n", p); ok(r); // N vuoto = mancante, due colonne
r = leggiLetture("0,3\n", p); errRiga(r, 1, "colonne");
// celle vuote in coda (selezione Excel più larga) ignorate
r = leggiLetture("0,3\t4\t\t\n", p); ok(r);

// 5. N non valido: decimale, negativo, testo
r = leggiLetture("0,2\t3,5\n0,4\t-1\n0,6\tx\n", p);
errRiga(r, 1, "N"); errRiga(r, 2, "N"); errRiga(r, 3, "N"); assert.equal(r.letture.length, 0);

// 6. profondità: non numerica, negativa, non crescente (numeri di riga del testo, intestazione compresa)
r = leggiLetture("z\tN\n0,2\t1\nabc\t2\n0,4\t3\n0,3\t4\n-1\t5\n", p);
errRiga(r, 3, "profondità"); errRiga(r, 5, "non crescente"); errRiga(r, 6, "profondità");
assert.equal(r.letture.length, 0);

// righe vuote ignorate; testo vuoto = errore
r = leggiLetture("\n0,2\t1\n\n0,4\t2\n\n", p); ok(r); assert.equal(r.letture.length, 2);
r = leggiLetture("  \n", p); assert.ok(r.errori.length && r.letture.length === 0);
r = leggiLetture("z\tN\n", p); assert.ok(r.errori.length && r.letture.length === 0);

// 7. valori così come sono: nessun arrotondamento della profondità
r = leggiLetture("0,125\t1\n", p); ok(r); assert.equal(r.letture[0].z_m, 0.125);
console.log("ok incolla");
