// N_SPT,eq dichiarato da β, riferito all'energia teorica (specifica approvata il 08/12/2026, claude/soilsite-nspteq-specifica.md).
// Fonte: EN ISO 22476-2, Allegato E (informativo), eq. E.3, p. 29, con m′ = 0 nella DP e nella SPT (convenzione C1):
// a parità di q_d, N_SPT,eq = β·N. SPT di riferimento AGI 1977, §8.1; limite d'uso AGI 1977, §8.2.1, p. 81.
// Caso numerico interno, dichiarato tale: controlla il codice, non convalida la formula.
import assert from "node:assert/strict";
import { nsptEqLetture, DICITURA_NSPT_EQ, RIFERIMENTI_NSPT_EQ } from "../moduli/nspteq.js";
import { calcolaBeta, SPT_RIFERIMENTO } from "../moduli/beta.js";
import { CATALOGO, calcolabile } from "../catalogo/catalogo.js";
import { colonneVisibili } from "../modello/colonne.js";
import { nuovaProva, serializza, deserializza, righeCalcolate } from "../modello/prova.js";
import { datiStampa } from "../modello/stampa.js";

const close = (a, b, t = 5e-4) => assert.ok(a !== null && Math.abs(a - b) <= t, `${a} ≠ ${b}`);
const DPSH_B = { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2 };
const AGI = { m_maglio_kg: 73, h_caduta_m: 0.75, A_punta_m2: Math.PI / 4 * 0.0508 ** 2, passo_m: 0.3 };
const L = (z, N, stato = "valida") => ({ z_m: z, N: stato === "valida" ? N : null, Nr: stato === "valida" ? 0 : null, stato });
const prova = (strumento, letture) => { const p = nuovaProva(); Object.assign(p.strumento, strumento); p.letture = letture; return p; };
const valori = (p) => nsptEqLetture(p).righe.map((r) => r.valore);

// 1. casi interni della specifica (§5)
let p = prova(DPSH_B, [L(0.2, 10), L(0.4, 25), L(0.6, 1), L(0.8, 0)]);
let r = nsptEqLetture(p);
assert.equal(r.beta.ok, true); close(r.beta.beta, 1.512);
close(r.righe[0].valore, 15.12); close(r.righe[1].valore, 37.799); // 37,8 a un decimale
close(r.righe[2].valore, 1.512);
assert.equal(r.righe[3].valore, 0); // N = 0 registrato: valore 0, non cella vuota
for (const [x, N] of r.righe.map((x, i) => [x, p.letture[i].N])) close(x.valore, calcolaBeta(p.strumento).beta * N, 1e-12);
p = prova(AGI, [L(0.3, 10)]); close(valori(p)[0], 11.434);
p = prova({ m_maglio_kg: 63.5, h_caduta_m: 0.76, A_punta_m2: SPT_RIFERIMENTO.A_m2, passo_m: 0.3 }, [L(0.3, 7), L(0.6, 23)]);
close(valori(p)[0], 7, 1e-12); close(valori(p)[1], 23, 1e-12);

// 2. D1: solo letture valide con N inserito; altrimenti cella vuota, mai 0
p = prova(DPSH_B, [L(0.2, null, "preforo"), L(0.4, 5), L(0.6, null, "rifiuto"), L(0.8, null, "mancante"), L(1.0, null), L(1.2, NaN)]);
r = nsptEqLetture(p);
assert.deepEqual(r.righe.map((x) => x.valore === null), [true, false, true, true, true, true]);
assert.ok(r.righe[0].motivo.includes("preforo")); assert.ok(r.righe[2].motivo.includes("rifiuto")); assert.ok(r.righe[3].motivo.includes("mancante"));
assert.equal(r.righe[4].motivo, "N da inserire"); assert.equal(r.righe[5].motivo, "N da inserire");
assert.equal(r.righe[1].motivo, null);

// 3. β non calcolabile: colonna vuota con il motivo di β
p = prova({ ...DPSH_B, passo_m: null }, [L(0.2, 5), L(0.4, 6)]);
r = nsptEqLetture(p);
assert.equal(r.beta.ok, false);
assert.ok(r.righe.every((x) => x.valore === null && x.motivo === "β non calcolata (manca: passo di misura)"), JSON.stringify(r.righe));
// convenzione C1 ereditata da β: le masse di aste e incudine non cambiano il valore
p = prova({ ...DPSH_B, m_aste_per_m_kg_m: 8, lunghezza_aste_m: 1, m_incudine_guida_kg: 30 }, [L(0.2, 10)]);
close(valori(p)[0], 15.12);
assert.deepEqual(nsptEqLetture(nuovaProva()).righe, []);

// 3bis. D6 (approvata il 09/12/2026): calcolo solo se |Δ − passo| ≤ 1 mm, come R_pd; Δ = tratto unico della lettura
p = prova(DPSH_B, [L(0.2, 10), L(0.5, 10), L(0.701, 10), L(0.9025, 10), L(0.9025, 10)]);
r = nsptEqLetture(p);
close(r.righe[0].valore, 15.12);                           // tratto 0–0,2 m
assert.equal(r.righe[1].valore, null);                     // Δ = 0,3 m con passo 0,2 m
assert.equal(r.righe[1].motivo, "intervallo di conteggio Δ diverso dal passo dichiarato (Δ 0,3 m, passo 0,2 m)");
close(r.righe[2].valore, 15.12);                           // Δ = 0,201 m: entro 1 mm
assert.equal(r.righe[3].valore, null);                     // Δ = 0,2015 m: oltre 1 mm
assert.equal(r.righe[4].valore, null); assert.equal(r.righe[4].motivo, "tratto nullo o non definito");
// primo tratto dal fondo del preforo
p = prova(DPSH_B, [L(0.4, null, "preforo"), L(0.6, 10)]); close(valori(p)[1], 15.12);
p = prova(DPSH_B, [L(0.3, null, "preforo"), L(0.6, 10)]); assert.equal(valori(p)[1], null);
// preset AGI 1977 (passo 0,30 m) con letture ogni 0,20 m: nessun valore
p = prova(AGI, [L(0.2, 10), L(0.4, 10)]); assert.deepEqual(valori(p), [null, null]);

// 4. dicitura approvata (§4) e riferimenti
assert.equal(DICITURA_NSPT_EQ,
  "N_SPT,eq — numero di colpi SPT equivalente, stato bozza: N_SPT,eq = β · N, con N grezzo della lettura. È riferito " +
  "all'energia teorica di caduta libera, non all'energia trasferita alle aste: non è N60 e non va corretto né normalizzato " +
  "come tale senza un rapporto energetico E_R misurato o dichiarato. Deriva dall'ipotesi di uguale resistenza dinamica tra " +
  "punta conica DP e campionatore SPT (assunzione di normalizzazione, non misura); la validità delle correlazioni SPT per la " +
  "punta conica non è generalmente provata (AGI 1977, §8.2.1).");
assert.ok(RIFERIMENTI_NSPT_EQ.some((x) => x.includes("EN ISO 22476-2") && x.includes("E.3")));
assert.ok(RIFERIMENTI_NSPT_EQ.some((x) => x.includes("AGI 1977") && x.includes("§8.1") && x.includes("§8.2.1")));

// 5. D4: catalogo bozza/calcolabile, solo interfaccia; N60, (N1)60 e correlazioni restano disabilitate
const v = CATALOGO.N_SPT_eq;
assert.equal(v.stato_fonte, "bozza"); assert.ok(calcolabile("N_SPT_eq"));
assert.equal(v.inclusione_documenti_ufficiali, "no"); assert.equal(v.derivazioni_automatiche, "nessuna");
assert.equal(v.visibilita, "interfaccia_e_test_interni"); assert.equal(v.avvertenza_obbligatoria, "si");
assert.ok(v.fonte.includes("E.3") && v.fonte.includes("AGI 1977"));
for (const id of ["N60", "N1_60", "I_D", "phi", "S_u", "moduli"]) assert.ok(!calcolabile(id), id);
p = prova(DPSH_B, [L(0.2, 10), L(0.4, null, "rifiuto")]);
assert.ok(colonneVisibili(p).some((c) => c.id === "N_SPT_eq"));
assert.ok(!colonneVisibili(p).some((c) => ["N60", "N1_60", "beta"].includes(c.id)));
const rc = righeCalcolate(p);
close(rc[0].N_SPT_eq, 15.12); assert.equal(rc[1].N_SPT_eq, null); assert.equal(rc[0].N60, null); assert.equal(rc[0].N1_60, null);

// 6. mai salvato nel JSON, assente dalla stampa
const txt = serializza(p);
assert.ok(!txt.includes("N_SPT") && !txt.includes("nspt"), "N_SPT,eq nel file");
assert.deepEqual(deserializza(txt), p);
p.cantiere = "Esempio"; p.id = "DP1";
const t = JSON.stringify(datiStampa(p, { dataStampa: "08/12/2026" }));
for (const parola of ["N_SPT", "energia teorica", "β", "SPT equivalente"]) assert.ok(!t.includes(parola), `«${parola}» nella stampa`);

console.log("ok nspteq");
