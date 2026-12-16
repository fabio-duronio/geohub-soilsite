// N60,E: normalizzazione energetica di N_SPT,eq con E_R dichiarato (specifica approvata il 09/12/2026,
// claude/soilsite-n60e-specifica.md). Fonte: Skempton (1986), Géotechnique 36(3), p. 430, eq. (8): N60 = N · ER_r / 60;
// ER_r ≤ 1 da eq. (6)–(7), p. 426. Sola correzione energetica: correzioni della Tab. 7 (p. 431) non applicate.
// Casi numerici interni, dichiarati tali: controllano il codice, non convalidano la formula.
import assert from "node:assert/strict";
import { n60eLetture, verificaER, ORIGINI_ER } from "../moduli/n60e.js";
import { nsptEqLetture } from "../moduli/nspteq.js";
import { CATALOGO, calcolabile } from "../catalogo/catalogo.js";
import { colonneVisibili } from "../modello/colonne.js";
import { nuovaProva, valida, serializza, deserializza, righeCalcolate } from "../modello/prova.js";
import { datiStampa } from "../modello/stampa.js";

const close = (a, b, t = 5e-4) => assert.ok(a !== null && Math.abs(a - b) <= t, `${a} ≠ ${b}`);
const uno = (x) => x.toFixed(1).replace(".", ",");
const DPSH_B = { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2 };
const ER = (E_R_percento, E_R_origine = "misurato", E_R_motivazione = "certificato di taratura n. 1") =>
  ({ E_R_percento, E_R_origine, E_R_motivazione });
const L = (z, N, stato = "valida") => ({ z_m: z, N: stato === "valida" ? N : null, Nr: stato === "valida" ? 0 : null, stato });
const prova = (strumento, letture) => { const p = nuovaProva(); Object.assign(p.strumento, DPSH_B, strumento); p.letture = letture; return p; };

// 1. valore base (§7): N_SPT,eq = 15,12 (DPSH-B, β = 1,512, N = 10); calcolo sul valore non arrotondato
let p = prova(ER(60), [L(0.2, 10)]);
const nspt = nsptEqLetture(p).righe[0].valore;
close(nspt, 15.12);
for (const [e, atteso] of [[60, "15,1"], [75, "18,9"], [100, "25,2"]]) {
  p = prova(ER(e), [L(0.2, 10)]);
  const r = n60eLetture(p).righe[0];
  assert.equal(r.motivo, null, `E_R ${e}`);
  close(r.valore, nspt * e / 60, 1e-12);
  assert.equal(uno(r.valore), atteso, `E_R ${e}: ${r.valore}`);
}
p = prova(ER(100), [L(0.2, 10)]); assert.ok(n60eLetture(p).righe[0].valore > nspt, "E_R > 60 %: N60,E > N_SPT,eq");
p = prova(ER(30, "dichiarato", "dichiarazione dell'esecutore"), [L(0.2, 10), L(0.4, 0)]);
close(n60eLetture(p).righe[0].valore, nspt / 2, 1e-12);
assert.equal(n60eLetture(p).righe[1].valore, 0); // N = 0 registrato: 0, non cella vuota

// 2. E_R: dato obbligatorio, nessun default
assert.equal(nuovaProva().strumento.E_R_percento, null);
assert.equal(nuovaProva().strumento.E_R_origine, null);
assert.equal(nuovaProva().strumento.E_R_motivazione, "");
assert.deepEqual([...ORIGINI_ER], ["misurato", "dichiarato"]);
const motivi = (s) => n60eLetture(prova(s, [L(0.2, 10), L(0.4, 12)])).righe;
for (const s of [{}, ER(null), ER(undefined)]) {
  assert.ok(motivi(s).every((r) => r.valore === null && r.motivo === "E_R non dichiarato"), JSON.stringify(motivi(s)));
}
// E_R non valido: errore di validazione e nessun valore (il modulo ricontrolla)
for (const v of [0, -5, 100.0001, 101, NaN, Infinity, "60"]) {
  const q = prova(ER(v), [L(0.2, 10)]);
  assert.ok(valida(q).some((m) => m.includes("E_R non valido")), `validazione E_R = ${v}: ${valida(q)}`);
  const r = n60eLetture(q).righe[0];
  assert.equal(r.valore, null, `E_R = ${v}`); assert.equal(r.motivo, "E_R non valido", `E_R = ${v}`);
  assert.equal(verificaER(q.strumento).ok, false);
}
for (const v of [0.5, 45, 60, 100]) assert.deepEqual(valida(prova(ER(v), [L(0.2, 10)])), [], `E_R = ${v}`);
// origine e motivazione: obbligatorie (anche per «misurato»)
for (const s of [ER(60, null), ER(60, ""), ER(60, "misurato", ""), ER(60, "misurato", "   "), ER(60, "dichiarato", "")]) {
  assert.ok(motivi(s).every((r) => r.valore === null && r.motivo === "E_R senza origine o motivazione"), JSON.stringify([s, motivi(s)]));
}
assert.ok(valida(prova(ER(60, "stimato"), [])).some((m) => m.includes("E_R_origine")), "origine non ammessa");
assert.ok(valida(prova(ER(60, "misurato", 5), [])).some((m) => m.includes("E_R_motivazione")), "motivazione non testuale");
assert.deepEqual(valida(prova(ER(60, null, ""), [])), []); // origine e motivazione assenti: motivo, non errore

// 3. motivo ereditato da N_SPT,eq (stato, N, β, D6)
p = prova(ER(60), [L(0.2, null, "preforo"), L(0.4, 5), L(0.6, null, "rifiuto"), L(0.8, null, "mancante"), L(1.0, null), L(1.25, 7)]);
let righe = n60eLetture(p).righe, ns = nsptEqLetture(p).righe;
assert.deepEqual(righe.map((r) => r.valore === null), [true, false, true, true, true, true]);
righe.forEach((r, i) => {
  if (r.valore === null) assert.equal(r.motivo, `N_SPT,eq non calcolato: ${ns[i].motivo}`, JSON.stringify(r));
  else assert.equal(r.motivo, null);
});
assert.ok(righe[0].motivo.includes("preforo") && righe[2].motivo.includes("rifiuto") && righe[3].motivo.includes("mancante"));
assert.ok(righe[4].motivo.includes("N da inserire") && righe[5].motivo.includes("passo"), JSON.stringify(righe));
p = prova({ ...ER(60), passo_m: null }, [L(0.2, 5)]);
assert.equal(n60eLetture(p).righe[0].motivo, "N_SPT,eq non calcolato: β non calcolata (manca: passo di misura)");
assert.deepEqual(n60eLetture(prova(ER(60), [])).righe, []);

// 4. dichiarazione: sostituita dalla dichiarazione unica (v0.4, 10/12/2026), controllata in test/bozze.test.mjs

// 5. catalogo, colonna, righe calcolate
const v = CATALOGO.N60_E;
assert.ok(v, "voce N60_E nel catalogo");
assert.equal(v.stato_fonte, "calcolabile_con_avvertenza"); assert.ok(calcolabile("N60_E"));
assert.equal(v.inclusione_documenti_ufficiali, "no"); assert.equal(v.derivazioni_automatiche, "nessuna");
assert.equal(v.avvertenza_obbligatoria, "si"); assert.equal(v.visibilita, "interfaccia_e_test_interni");
assert.ok(v.fonte.includes("Skempton 1986") && v.fonte.includes("eq. (8)")); assert.equal(v.unita, "colpi");
for (const id of ["N60", "N1_60"]) assert.ok(!calcolabile(id), id); // M (moduli) calcolabile in bozza dalla v1.0
p = prova(ER(75), [L(0.2, 10)]);
const cols = colonneVisibili(p), ids = cols.map((c) => c.id);
assert.equal(ids.indexOf("N60_E"), ids.indexOf("N_SPT_eq") + 1, "N60,E dopo N_SPT,eq: " + ids);
assert.equal(cols.find((c) => c.id === "N60_E").etichetta, "N60,E");
assert.ok(!ids.includes("N60") && !ids.includes("N1_60"));
const rc = righeCalcolate(p)[0];
close(rc.N60_E, nspt * 75 / 60, 1e-12); assert.equal(rc.N60, null); assert.equal(rc.N1_60, null);

// 6. file: v0.2 senza E_R valido; E_R salvato e riletto; N60,E mai salvato; nulla in stampa
const vecchia = nuovaProva(); Object.assign(vecchia.strumento, DPSH_B); vecchia.letture = [L(0.2, 10)];
for (const k of ["E_R_percento", "E_R_origine", "E_R_motivazione"]) delete vecchia.strumento[k];
const lettaV = deserializza(JSON.stringify(vecchia));
assert.equal(n60eLetture(lettaV).righe[0].motivo, "E_R non dichiarato");
p = prova(ER(72.5, "misurato", "misura di energia, rapporto n. 7"), [L(0.2, 10)]);
const txt = serializza(p);
assert.ok(!txt.includes("N60_E") && !txt.includes("N60,E"), "N60,E nel file");
const letta = deserializza(txt);
assert.deepEqual(letta, p);
assert.equal(letta.strumento.E_R_percento, 72.5); assert.equal(letta.strumento.E_R_origine, "misurato");
assert.equal(letta.strumento.E_R_motivazione, "misura di energia, rapporto n. 7");
p.cantiere = "Esempio"; p.id = "DP1";
const testoBase = (d) => JSON.stringify({ ...d, sezioni: d.sezioni.filter((s) => !s.differenze).map(({ dichiarazioni, ...s }) => s) }); // v1.0.4: rapporto base, senza parametri, differenze e dichiarazioni di R_pd e β
const t = testoBase(datiStampa(p, { dataStampa: "09/12/2026", parametri: false }));
for (const parola of ["N60,E", "N60_E", "E_R", "Skempton", "72,5", "rapporto n. 7"]) assert.ok(!t.includes(parola), `«${parola}» nella stampa`);

console.log("ok n60e");
