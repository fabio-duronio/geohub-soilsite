// Stampa A4 del rapporto di prova (specifica approvata il 02/12/2026, claude/soilsite-stampa-specifica.md).
// Solo dati: modello/stampa.js prepara testi e tabelle; dalla v1.0.4 R_pd, β e N_SPT,eq entrano nel rapporto.
import assert from "node:assert/strict";
import { datiStampa, DICITURA, TITOLO } from "../modello/stampa.js";
import { nuovaProva, serializza } from "../modello/prova.js";
import { DICHIARAZIONE_TENSIONI } from "../moduli/tensioni.js";

const S = (id, da, a, natura = "", g = null, gs = null) => ({ id, z_da_m: da, z_a_m: a, natura, gamma_kN_m3: g, gamma_sat_kN_m3: gs, note: "" });
const L = (z, N) => (N === "P" ? { z_m: z, N: null, Nr: null, stato: "preforo" }
  : N === "R" ? { z_m: z, N: null, Nr: null, stato: "rifiuto" }
  : N === null ? { z_m: z, N: null, Nr: null, stato: "mancante" } : { z_m: z, N, Nr: 0, stato: "valida" });
const OPZ = { dataStampa: "02/12/2026" };
const esempio = () => {
  const p = nuovaProva();
  p.cantiere = "Ortona – via Esempio"; p.id = "DP1"; p.data_prova = "28/11/2026";
  Object.assign(p.strumento, { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2, m_aste_per_m_kg_m: 6, lunghezza_aste_m: 1, m_incudine_guida_kg: 18 });
  p.strati = [S("1", 0, 1.0, "limo argilloso", 18.5, 19.5), S("2", 1.0, 3.0, "sabbia limosa")];
  p.letture = [L(0.2, "P"), L(0.4, 3), L(0.6, 4), L(0.8, 5), L(1.0, "R"), L(1.4, 9), L(1.6, null), L(1.8, 11), L(2.0, 0)];
  p.falda.quota_m = 2.5;
  return p;
};
const testo = (x) => JSON.stringify(x);

// 1. sezioni nell'ordine approvato il 02/12/2026
let p = esempio();
const prima = serializza(p);
let d = datiStampa(p, OPZ);
assert.equal(d.bloccata, null);
assert.equal(d.titolo, TITOLO);
assert.equal(TITOLO, "GeoHub-SoilSite – Prova penetrometrica dinamica");
assert.deepEqual(d.sezioni.map((s) => s.titolo), ["1. Identificazione", "2. Strumento", "3. Strati e falda",
  "4. Profilo N/profondità", "5. Statistiche per strato (N grezzo)", "6. Letture", "7. Avvisi, note e dicitura",
  "8. Parametri stimati da correlazione", "9. Differenze attese rispetto ad altri programmi"]);
// v1.0.4: parametri inclusi per impostazione, esclusi solo con parametri: false; «Differenze attese» sempre in fondo
assert.deepEqual(datiStampa(esempio(), { ...OPZ, parametri: false }).sezioni.slice(6).map((s) => s.titolo), ["7. Avvisi, note e dicitura", "9. Differenze attese rispetto ad altri programmi".replace("9.", "8.")]);
const sez = (k) => d.sezioni[k - 1];

// 2. identificazione: campi vuoti «non fornito»; versioni e data di stampa
assert.deepEqual(sez(1).righe.slice(0, 3), [["Cantiere", "Ortona – via Esempio"], ["Identificativo prova", "DP1"], ["Data della prova", "28/11/2026"]]);
assert.ok(sez(1).righe.some(([k, v]) => k === "Data di stampa" && v === "02/12/2026"));
assert.ok(sez(1).righe.some(([k]) => k === "Versione dell'app") && sez(1).righe.some(([k]) => k === "Versione del catalogo"));
assert.ok(!sez(1).righe.some(([k]) => k === "Allegato n."), "allegato solo se indicato");
assert.ok(datiStampa(p, { ...OPZ, allegato: "3" }).sezioni[0].righe.some(([k, v]) => k === "Allegato n." && v === "3"));
const vuota = esempio(); vuota.cantiere = ""; vuota.data_prova = "  ";
const r1 = datiStampa(vuota, OPZ).sezioni[0].righe;
assert.deepEqual(r1[0], ["Cantiere", "non fornito"]); assert.deepEqual(r1[2], ["Data della prova", "non fornito"]);
assert.equal(datiStampa(vuota, OPZ).intestazione.cantiere, "non fornito");

// 3. strumento: ogni campo vuoto «non fornito»; virgola decimale; H′ solo con rivestimento
const st = Object.fromEntries(sez(2).righe);
assert.equal(st["Massa del maglio (kg)"], "63,5"); assert.equal(st["Area della punta (m²)"], "0,002");
assert.equal(st["Classe"], "non fornito"); assert.equal(st["Angolo della punta (°)"], "non fornito");
assert.equal(st["Prova con rivestimento"], "no"); assert.ok(!("Caduta sul rivestimento H′ (m)" in st));
assert.equal(st["Lunghezza di un'asta (m)"], "1");
assert.equal(st["β (Pasqualini 1983; SPT di riferimento AGI 1977)"], "1,512"); // v1.0.4: β nello Strumento (A_DP 20 cm², SPT AGI 1977)
// valori dello strumento come inseriti (fino a 6 cifre significative), non arrotondati a 3 decimali
const agi = esempio(); agi.strumento.A_punta_m2 = Math.PI / 4 * 0.0508 ** 2;
assert.equal(Object.fromEntries(datiStampa(agi, OPZ).sezioni[1].righe)["Area della punta (m²)"], "0,00202683");
const riv = esempio(); riv.strumento.rivestimento_usato = true; riv.letture[1].Nr = 4;
const stR = Object.fromEntries(datiStampa(riv, OPZ).sezioni[1].righe);
assert.equal(stR["Prova con rivestimento"], "sì"); assert.equal(stR["Caduta sul rivestimento H′ (m)"], "non fornito");

// 4. strati e falda
assert.deepEqual(sez(3).tabella.intestazione, ["Strato", "Da (m)", "A (m)", "Natura", "γ (kN/m³)", "γsat (kN/m³)"]);
assert.deepEqual(sez(3).tabella.righe, [["1", "0,0", "1,0", "limo argilloso", "18,5", "19,5"], ["2", "1,0", "3,0", "sabbia limosa", "non fornito", "non fornito"]]);
assert.equal(sez(3).falda, "2,5 m dal piano campagna");
const nf = esempio(); nf.falda.quota_m = null; assert.equal(datiStampa(nf, OPZ).sezioni[2].falda, "non dichiarata");

// 5. profilo: dati del grafico (stessa funzione dello schermo), nota se la falda è sotto l'asse
assert.equal(sez(4).profilo.asseX.max, 15); assert.equal(sez(4).nota, null);
const fp = esempio(); fp.falda.quota_m = 7.5; assert.ok(datiStampa(fp, OPZ).sezioni[3].nota.includes("7,5 m"));

// 6. statistiche: stessi valori dello schermo, esclusioni e soglie dichiarate, istogrammi
assert.deepEqual(sez(5).tabella.intestazione, ["Strato", "Intervallo (m)", "Natura", "n", "Media", "Mediana", "s", "Min", "Max", "Avviso"]);
assert.deepEqual(sez(5).tabella.righe[0], ["1", "0,0–1,0", "limo argilloso", "3", "4,0", "4,0", "1,0", "3", "5", "statistiche poco rappresentative"]);
// strato 2: 9 (dopo il rifiuto, tratto 1,0–1,4), 11, 0 → media 6,7; mediana 9,0; s 5,9
assert.deepEqual(sez(5).tabella.righe[1], ["2", "1,0–3,0", "sabbia limosa", "3", "6,7", "9,0", "5,9", "0", "11", "statistiche poco rappresentative"]);
assert.ok(sez(5).esclusioni.includes("a cavallo 0") && sez(5).esclusioni.includes("mancanti 1"));
assert.ok(sez(5).soglie.includes("5") && sez(5).soglie.includes("10"));
assert.equal(sez(5).istogrammi.length, 2); assert.ok(sez(5).istogrammi[0].titolo.includes("classi di ampiezza 1 colpo"));

// 7. letture: z, N, stato, strato, tratto, tensioni verticali (08/12/2026); Nr solo con rivestimento
const T = ["σv0 (kPa)", "u0 (kPa)", "σ′v0 (kPa)", "N_SPT,eq", "R_pd (MPa)"];
assert.deepEqual(sez(6).tabella.intestazione, ["z (m)", "N (colpi)", "Stato", "Strato", "Tratto (m)", ...T]);
const R = sez(6).tabella.righe;
// v1.0.4: N_SPT,eq = β·N con β = 1,51193 (calcolo a mano: (63,5·0,75/(0,002·0,2))/(63,5·0,76/(20,428e-4·0,3)));
// R_pd = q_d (Allegato E): z 0,4, N 3: m′ = 6·1 + 18 = 24 kg, q_d = 63,5/87,5 · 63,5·9,81·0,75/(0,002·0,2/3) = 2,543 MPa;
// z 1,8, N 11: m′ = 6·2 + 18 = 30 kg, q_d = 63,5/93,5 · 467,20/(0,002·0,2/11) = 8,726 MPa; Δ 0,4 m ≠ passo e N = 0: «—».
assert.deepEqual(R[0], ["0,2", "—", "preforo", "—", "—", "3,7", "0,0", "3,7", "—", "—"]);
assert.deepEqual(R[1], ["0,4", "3", "valida", "1 – limo argilloso", "0,2–0,4", "7,4", "0,0", "7,4", "4,5", "2,54"]);
assert.deepEqual(R[4], ["1,0", "—", "rifiuto", "—", "—", "18,5", "0,0", "18,5", "—", "—"]);
assert.deepEqual(R[5], ["1,4", "9", "valida", "2 – sabbia limosa", "1,0–1,4", "—", "—", "—", "—", "—"]);   // dopo il rifiuto, Δ 0,4 m
assert.deepEqual(R[6], ["1,6", "—", "mancante", "—", "—", "—", "—", "—", "—", "—"]);
assert.deepEqual(R[7], ["1,8", "11", "valida", "2 – sabbia limosa", "1,6–1,8", "—", "—", "—", "16,6", "8,73"]);  // dopo il mancante
assert.deepEqual(R[8], ["2,0", "0", "valida", "2 – sabbia limosa", "1,8–2,0", "—", "—", "—", "0,0", "—"]);
const sc = esempio(); sc.strati[0].z_a_m = 1.2; sc.strati[1].z_da_m = 1.2; sc.letture[5].assegnazione = "2"; // 1,0–1,4 a cavallo
assert.equal(datiStampa(sc, OPZ).sezioni[5].tabella.righe[5][3], "2 – sabbia limosa (scelta)");
sc.letture[5].assegnazione = "esclusa"; assert.equal(datiStampa(sc, OPZ).sezioni[5].tabella.righe[5][3], "esclusa");
const dR = datiStampa(riv, OPZ).sezioni[5].tabella;
assert.deepEqual(dR.intestazione, ["z (m)", "Np (colpi punta)", "Nr (colpi rivestimento)", "Stato", "Strato", "Tratto (m)", ...T]);
assert.deepEqual(dR.righe[1].slice(0, 3), ["0,4", "3", "4"]); assert.equal(dR.righe[0][2], "—");

// tensioni: dichiarazione della convenzione, falda non rilevata, avviso per γ mancante (08/12/2026)
assert.ok(sez(6).descrizione.includes(DICHIARAZIONE_TENSIONI));
assert.ok(sez(7).avvisi.some((x) => x.includes("γ dello strato 2")), sez(7).avvisi.join(" | "));
const fr = esempio(); fr.falda.quota_m = null; fr.falda.non_rilevata = true;
assert.equal(datiStampa(fr, OPZ).sezioni[2].falda, "non rilevata entro la profondità della prova");

// 8. avvisi, note e dicitura
const a = sez(7).avvisi;
assert.ok(a.some((x) => x.includes("Lettura a 1,4 m: tratto 1,0–1,4 m diverso dal passo")));
assert.ok(a.some((x) => x === "Strumento: campi non forniti: classe, angolo della punta."), a.join(" | "));
assert.equal(sez(7).dicitura, DICITURA);
assert.equal(DICITURA, "Il presente documento non attribuisce valori caratteristici né di progetto ai parametri geotecnici. " +
  "La caratterizzazione e la modellazione geotecnica sono responsabilità del progettista (NTC 2018, §6.2.2). " +
  "Per l'individuazione e la scelta dei valori caratteristici si vedano i §§ C6.2.2.3 e C6.2.2.4 della Circolare n. 7/2019.");
assert.deepEqual(sez(7).note, []);
const nt = esempio(); nt.note = "Prova interrotta per pioggia"; nt.strumento.note = "Aste nuove";
assert.deepEqual(datiStampa(nt, OPZ).sezioni[6].note, ["Prova: Prova interrotta per pioggia", "Strumento: Aste nuove"]);
// avviso del preset passato dall'interfaccia, riportato tra gli avvisi
const ag = datiStampa(p, { ...OPZ, avvisoPreset: "Preset storico AGI 1977 (§8.2): testo" });
assert.ok(ag.sezioni[6].avvisi.includes("Preset storico AGI 1977 (§8.2): testo"));

// 9. v1.0.4: R_pd per strato nelle statistiche, avvertenza e dichiarazioni di R_pd e β nelle letture; nessuna «bozza»
{
  const s5 = sez(5).rpd, s6 = sez(6);
  assert.equal(s5.titolo, "R_pd per strato (MPa)");
  // strato 1: 2,54; 3,39; 4,24 MPa (N 3, 4, 5, m′ 24 kg) → media 3,39, s 0,85 (calcolo a mano)
  assert.deepEqual(s5.tabella.righe[0].slice(0, 7), ["1", "0,0–1,0", "limo argilloso", "3", "3,39", "3,39", "0,85"]);
  assert.ok(s5.nota.includes("Non sostituisce il giudizio professionale"));
  assert.ok(s6.dichiarazioni.some((x) => x.startsWith("β — coefficiente")) && s6.dichiarazioni.some((x) => x.includes("Allegato E")));
  for (const q of [esempio(), riv]) assert.ok(!testo(datiStampa(q, OPZ)).includes("bozza"), "nessuna «bozza» nella stampa");
}

// 10. stampa bloccata: errori nei dati o nessuna lettura
const err = esempio(); err.letture[2].z_m = 0.3;
let b = datiStampa(err, OPZ);
assert.ok(b.bloccata.startsWith("Stampa non disponibile: i dati hanno errori")); assert.deepEqual(b.sezioni, []);
const nl = esempio(); nl.letture = [];
b = datiStampa(nl, OPZ); assert.equal(b.bloccata, "Stampa non disponibile: nessuna lettura inserita.");
const nan = esempio(); nan.letture[1].N = NaN; assert.ok(datiStampa(nan, OPZ).bloccata);
// consentita senza strati e con strumento vuoto, con avvisi
const ns = esempio(); ns.strati = []; ns.strumento = nuovaProva().strumento;
d = datiStampa(ns, OPZ); assert.equal(d.bloccata, null);
assert.ok(d.sezioni[6].avvisi.some((x) => x.includes("nessuno strato")));
assert.equal(d.sezioni[2].tabella.righe.length, 0); assert.equal(d.sezioni[4].tabella.righe.length, 0); assert.equal(d.sezioni[4].rpd.tabella.righe.length, 0);

// 11. intestazione e piè di pagina
d = datiStampa(p, OPZ);
assert.deepEqual(d.intestazione, { titolo: TITOLO, cantiere: "Ortona – via Esempio", id: "DP1" });
assert.ok(d.piede.includes("02/12/2026") && d.piede.includes("SoilSite"));

// 12. nulla salvato: la prova non cambia
assert.equal(serializza(p), prima);
console.log("ok stampa");
