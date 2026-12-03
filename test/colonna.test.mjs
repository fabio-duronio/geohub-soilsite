// Colonna stratigrafica (specifica approvata il 02/12/2026, claude/soilsite-colonna-specifica.md).
// Riconoscimento della natura: convenzione di visualizzazione, non classificazione geologica.
import assert from "node:assert/strict";
import { riconosciNatura, RETINI, SIGLE } from "../modello/retini.js";
import { datiColonna, DICHIARAZIONE_RETINI } from "../modello/colonna.js";
import { datiStampa } from "../modello/stampa.js";
import { nuovaProva, serializza } from "../modello/prova.js";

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
assert.deepEqual(c.avvisi, ["Strato 2: natura «terreno di riporto» non associata a un retino CARG (nessuna parola riconosciuta); fascia bianca."]);
// attribuzione CC BY 4.0 (decisione del 03/12/2026, claude/soilsite-attribuzione-carg-specifica.md), con l'URL della pagina originale
const URL_CARG = "https://www.isprambiente.gov.it/it/pubblicazioni/periodici-tecnici/i-quaderni-serie-iii-del-sgi/carta-geologica-ditalia-alla-scala-1-50-000-aggiornamento-ed-integrazioni-delle-linee-guida-della-carta-geologica-ditalia-alla-scala-1-50-000-versione-1-0-2022";
assert.equal(DICHIARAZIONE_RETINI, "Retini tessiturali – Simbologia / Dati cartografici: ISPRA – Servizio Geologico d'Italia, Progetto CARG " +
  `(Libreria dei simboli, Quaderno 15, Strato 18), licenza CC BY 4.0, ${URL_CARG}. ` +
  "Riconoscimento dalla natura dello strato: convenzione di visualizzazione, non classificazione geologica. " +
  "Retini in nero per scelta di SoilSite; la colorazione CARG dipende dalla genesi, non registrata nell'app.");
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
for (const parola of ["R_pd", "q_d", "bozza"]) assert.ok(!JSON.stringify(d).includes(parola), parola);
console.log("ok colonna");
