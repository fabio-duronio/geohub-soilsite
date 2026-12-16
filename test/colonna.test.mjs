// Colonna stratigrafica (specifica approvata il 02/12/2026, claude/soilsite-colonna-specifica.md).
// Riconoscimento della natura: convenzione di visualizzazione, non classificazione geologica.
import assert from "node:assert/strict";
import { riconosciNatura, retinoStrato, RETINI, SIGLE, SCELTE_RETINO, RETINO_NESSUNO } from "../modello/retini.js";
import { datiColonna, DICHIARAZIONE_RETINI } from "../modello/colonna.js";
import { datiStampa } from "../modello/stampa.js";
import { nuovaProva, serializza, deserializza, valida } from "../modello/prova.js";
import { nuovaProvaCptm, validaCptm } from "../modello/cptm.js";

const S = (id, da, a, natura = "") => ({ id, z_da_m: da, z_a_m: a, natura, gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "" });
const L = (z, N) => ({ z_m: z, N, Nr: 0, stato: "valida" });
const r = (t) => { const x = riconosciNatura(t); return [x.componenti.join(""), x.retino?.id ?? null, x.motivo]; };

// 1. sigle elementari CARG (Strato 18)
assert.deepEqual(SIGLE, { G: "ghiaia", S: "sabbia", L: "limo", A: "argilla", T: "torba", B: "blocchi" });
// 2. prima parola = dominante, seconda = subordinata; retino della combinazione se esiste nella libreria
assert.deepEqual(r("sabbia limosa"), ["SL", "SL/LS", null]);
assert.deepEqual(r("limo argilloso"), ["LA", "LA/AL", null]);
assert.deepEqual(r("Ghiaia sabbiosa"), ["GS", "GS/SG", null]);
assert.deepEqual(r("limi sabbiosi"), ["LS", "SL/LS", null]);
assert.deepEqual(r("ARGILLA"), ["A", "A", null]);
assert.deepEqual(r("torba"), ["T", "T", null]);
assert.deepEqual(r("argille torbose"), ["AT", "AT/TA", null]);
assert.deepEqual(r("blocchi e ghiaie"), ["BG", "BG/GB", null]);
assert.deepEqual(r("sabbia fine, sabbia media"), ["S", "S", null]);            // ripetizioni ignorate
assert.deepEqual(r("limo con sabbia"), ["LS", "SL/LS", null]);
// 3. non riconosciuto: nessuna parola, combinazione non nella libreria, più di due componenti
assert.deepEqual(r("terreno di riporto"), ["", null, "nessuna parola riconosciuta"]);
assert.deepEqual(r(""), ["", null, "nessuna parola riconosciuta"]);
assert.deepEqual(r("blocchi in matrice limosa"), ["BL", null, "combinazione non prevista nella libreria CARG"]);
assert.deepEqual(r("sabbia con ghiaia e limo"), ["SGL", null, "più di due componenti"]);
assert.deepEqual(r("limitato spessore"), ["", null, "nessuna parola riconosciuta"]);   // solo parole intere
assert.deepEqual(r("calcareniti"), ["", null, "nessuna parola riconosciuta"]);
// 4. ogni retino ha nome e definizione grafica
for (const [id, x] of Object.entries(RETINI)) assert.ok(x.nome && (x.righe || x.svg), id);

// 5. dati della colonna: una fascia per strato completo, ordinata; lacune senza fascia; falda; legenda; avvisi
const p = nuovaProva();
p.strati = [S("2", 1.0, 2.0, "terreno di riporto"), S("1", 0, 1.0, "limo argilloso"), S("3", 2.5, 4.0, "ghiaia sabbiosa"), S("4", 4.0, null, "sabbia")];
p.letture = [L(0.2, 3), L(0.4, 4)];
p.falda.quota_m = 2.2;
const prima = serializza(p);
const c = datiColonna(p);
assert.deepEqual(c.fasce.map((f) => [f.id, f.z_da, f.z_a, f.etichetta, f.retino?.id ?? null]),
  [["1", 0, 1.0, "1 – limo argilloso", "LA/AL"], ["2", 1.0, 2.0, "2 – terreno di riporto", null], ["3", 2.5, 4.0, "3 – ghiaia sabbiosa", "GS/SG"]]);
assert.deepEqual(c.limiti, [0, 1.0, 2.0, 2.5, 4.0]);
assert.deepEqual(c.falda, { quota: 2.2 });
assert.deepEqual(c.legenda.map((v) => v.testo), ["LA/AL – limo e argilla", "GS/SG – ghiaia e sabbia", "non riconosciuto"]);
assert.deepEqual(c.avvisi, ["Strato 2: natura «terreno di riporto» non associata a un retino CARG (nessuna parola riconosciuta); fascia bianca (si può scegliere il retino nella tabella degli strati)."]);
// attribuzione CC BY 4.0 (decisione del 03/12/2026, claude/soilsite-attribuzione-carg-specifica.md), con l'URL della pagina originale
const URL_CARG = "https://www.isprambiente.gov.it/it/pubblicazioni/periodici-tecnici/i-quaderni-serie-iii-del-sgi/carta-geologica-ditalia-alla-scala-1-50-000-aggiornamento-ed-integrazioni-delle-linee-guida-della-carta-geologica-ditalia-alla-scala-1-50-000-versione-1-0-2022";
assert.equal(DICHIARAZIONE_RETINI, "Retini tessiturali – Simbologia / Dati cartografici: ISPRA – Servizio Geologico d'Italia, Progetto CARG " +
  `(Libreria dei simboli, Quaderno 15, Strato 18), licenza CC BY 4.0, ${URL_CARG}. ` +
  "Retino scelto per lo strato o riconosciuto in automatico dalla natura: convenzione di visualizzazione, non classificazione geologica. " +
  "Colori CARG secondo la genesi indicata dal geologo per lo strato (v1.0); nero se la genesi non è indicata o se la libreria non colora quella combinazione.");
// senza strati né falda
const v = datiColonna(nuovaProva());
assert.deepEqual([v.fasce, v.legenda, v.avvisi, v.falda], [[], [], [], null]);
// nessun dato salvato
assert.equal(serializza(p), prima);

// 6. stampa: colonna nella sezione del profilo, legenda dei retini, dichiarazione, avviso; nessuna traccia di R_pd
const q = nuovaProva(); Object.assign(q, { cantiere: "Esempio", id: "DP1" });
q.strati = [S("1", 0, 1.0, "limo argilloso"), S("2", 1.0, 2.0, "terreno di riporto")]; q.letture = [L(0.2, 3), L(1.4, 5)];
const d = datiStampa(q, { dataStampa: "02/12/2026" });
const s4 = d.sezioni[3];
assert.equal(s4.titolo, "4. Profilo N/profondità");
assert.deepEqual(s4.colonna.fasce.map((f) => f.retino?.id ?? null), ["LA/AL", null]);
assert.equal(s4.dichiarazioneRetini, DICHIARAZIONE_RETINI);
assert.ok(d.sezioni[6].avvisi.some((a) => a.startsWith("Strato 2: natura «terreno di riporto» non associata")));
assert.ok(!JSON.stringify(d).includes("bozza"), "nessuna «bozza» nel rapporto"); // v1.0.4: R_pd nel rapporto

// 7. retino scelto per strato (v0.5.1, campo facoltativo retino_carg): prevale sulla natura; «nessuno» = bianco senza avviso
assert.deepEqual(SCELTE_RETINO, [...Object.keys(RETINI), "nessuno"]);
assert.equal(SCELTE_RETINO.length, 17); // 16 retini dello Strato 18 + «nessuno»
const R = (s) => { const x = retinoStrato(s); return [x.retino?.id ?? null, x.motivo, x.origine]; };
assert.deepEqual(R(S("1", 0, 1, "Coltre")), [null, "nessuna parola riconosciuta", "natura"]);                // automatico, come prima
assert.deepEqual(R({ ...S("1", 0, 1, "Coltre"), retino_carg: "LA/AL" }), ["LA/AL", null, "scelto"]);         // scelta esplicita
assert.deepEqual(R({ ...S("1", 0, 1, "sabbia"), retino_carg: "A" }), ["A", null, "scelto"]);                 // la scelta prevale sulla natura
assert.deepEqual(R({ ...S("1", 0, 1, "sabbia"), retino_carg: RETINO_NESSUNO }), [null, null, "nessuno"]);
assert.deepEqual(R({ ...S("1", 0, 1, "sabbia"), retino_carg: null }), ["S", null, "natura"]);                // null = automatico
const k = nuovaProva();
k.strati = [{ ...S("1", 0, 1, "Coltre"), retino_carg: "LA/AL" }, { ...S("2", 1, 2, "riporto"), retino_carg: "nessuno" }, S("3", 2, 3, "terreno vegetale"), S("4", 3, 4, "sabbia")];
const ck = datiColonna(k);
assert.deepEqual(ck.fasce.map((f) => [f.retino?.id ?? null, f.origine]), [["LA/AL", "scelto"], [null, "nessuno"], [null, "natura"], ["S", "natura"]]);
assert.deepEqual(ck.legenda.map((v) => v.testo), ["LA/AL – limo e argilla", "S – sabbia", "non riconosciuto", "nessun retino (scelta)"]);
assert.deepEqual(ck.avvisi, ["Strato 3: natura «terreno vegetale» non associata a un retino CARG (nessuna parola riconosciuta); fascia bianca (si può scegliere il retino nella tabella degli strati)."]);
// file: campo salvato come dato dichiarato, letto di nuovo; valori non previsti rifiutati (DP e CPTM); file senza campo validi
k.letture = [L(0.2, 3)];
assert.deepEqual(valida(k), []);
assert.equal(deserializza(serializza(k)).strati[0].retino_carg, "LA/AL");
assert.deepEqual(valida({ ...k, strati: [{ ...k.strati[0], retino_carg: "XX" }] }), ["strati[0].retino_carg: retino non previsto (sigla CARG dello Strato 18, «nessuno» o vuoto)"]);
const c2 = nuovaProvaCptm(); c2.strumento.unita = "kPa"; c2.strati = [{ ...S("1", 0, 1, "Coltre"), retino_carg: "GS/SG" }];
assert.deepEqual(validaCptm(c2), []);
assert.ok(validaCptm({ ...c2, strati: [{ ...c2.strati[0], retino_carg: "GS" }] }).some((e) => e.startsWith("strati[0].retino_carg")));
console.log("ok colonna");
