// Controllo nel browser di R_pd per lettura e per strato (richiede playwright-core e Chrome).
// Uso: node test/browser/rpd.browser.mjs <cartella dell'app> [percorso di Chrome]
// Variabili facoltative: SCREENSHOT (letture e sezione 7), SCREENSHOT_DATI (letture con dati dello strumento mancanti).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join, normalize, extname, resolve } from "node:path";
import { chromium } from "playwright-core";

const radice = resolve(process.argv[2] ?? "."), exe = process.argv[3] ?? "/usr/bin/google-chrome";
const TIPI = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const server = createServer((req, res) => {
  const f = join(radice, normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([/\\])+/, ""));
  if (!f.startsWith(radice)) { res.writeHead(403).end(); return; }
  try { const b = readFileSync(f); res.writeHead(200, { "Content-Type": TIPI[extname(f)] ?? "application/octet-stream" }).end(b); }
  catch { res.writeHead(404).end(); }
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
const errori = []; page.on("pageerror", (e) => errori.push(e.message));
page.on("response", (r) => r.status() >= 400 && !r.url().endsWith("/favicon.ico") && errori.push(`${r.status()} ${r.url()}`));
page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errori.push(m.text()));
await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// esempio interno della specifica: preforo, N = 0, mancante, rifiuto, Δ diverso dal passo
await page.evaluate(() => {
  const p = window.__soilsite.prova;
  p.cantiere = "Esempio"; p.id = "DP1";
  Object.assign(p.strumento, { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, m_aste_per_m_kg_m: 6, lunghezza_aste_m: 1, m_incudine_guida_kg: 18, passo_m: 0.2 });
  const L = (z, N, stato = "valida") => ({ z_m: z, N: stato === "valida" ? N : null, Nr: stato === "valida" ? 0 : null, stato });
  p.letture = [L(0.2, null, "preforo"), L(0.4, 10), L(0.6, 0), L(0.8, null, "mancante"), L(1.0, 10), L(1.2, null, "rifiuto"), L(1.4, 10), L(1.8, 10)];
  p.strati = [
    { id: "1", z_da_m: 0, z_a_m: 1.0, natura: "limo argilloso", gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "" },
    { id: "2", z_da_m: 1.0, z_a_m: 3.0, natura: "sabbia limosa", gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "" }];
  window.__soilsite.imposta(p);
});
const intest = await page.$$eval("#letture thead tr:last-child th", (th) => th.map((x) => x.textContent));
ok(intest.includes("R_pd (MPa) – bozza"), "intestazione della colonna: " + intest);
const celle = () => page.$$eval("#letture tbody td.rpd", (td) => td.map((x) => ({ valore: x.querySelector(".valore").textContent, riga: x.querySelector(".tratto").textContent, titolo: x.title })));
let C = await celle();
ok(C.length === 8, "una cella R_pd per riga");
ok(C[6].valore === "7,93" && C[6].riga === "Δ 0,2 m · m′ 30,0 kg", "lettura a 1,4 m: " + JSON.stringify(C[6]));
ok(C[6].titolo.includes("r_d 11,68 MPa"), "r_d nel dettaglio: " + C[6].titolo);
ok(C[1].valore === "8,48" && C[1].riga === "Δ 0,2 m · m′ 24,0 kg", "lettura a 0,4 m (1 asta): " + JSON.stringify(C[1]));
ok(C[2].valore === "—" && C[2].riga === "N = 0: avanzamento senza colpi", "N = 0: " + JSON.stringify(C[2]));
ok(C[7].valore === "—" && C[7].riga.startsWith("intervallo di conteggio Δ diverso dal passo dichiarato"), "Δ diverso dal passo: " + C[7].riga);
ok(C[5].riga === "rifiuto: N non misurato" && C[0].riga === "preforo" && C[3].riga === "lettura mancante", "preforo, rifiuto, mancante");
ok(!C.some((c) => c.valore === "0,00"), "mai R_pd = 0");
// etichetta del campo dello strumento
ok((await page.textContent("#strumento")).includes("Lunghezza di un'asta (m)"), "etichetta «Lunghezza di un'asta (m)»");
// sezione 7: dichiarazioni e avvertenza sempre visibili
const dich = await page.textContent("#rpd-dichiarazioni");
for (const t of ["Il risultato è una stima basata su una formula tecnica documentata", "informativo", "non convalida la formula",
  "aste intere, inclusa la parte fuori terra", "generalizzazione rispetto all'Allegato E", "9,81 m/s²", "non è un parametro di progetto"])
  ok(dich.includes(t), "dichiarazione: " + t);
const righe = () => page.$$eval("#rpd-tabella tbody tr", (tr) => tr.map((r) => [...r.children].map((td) => td.textContent)));
let R = await righe();
ok(R.length === 2, "due strati");
// strato 1: 8,48 e 7,93 → media 8,20; n = 2 (< 5); una lettura N = 0
ok(R[0][0] === "1" && R[0][3] === "2" && R[0][4].startsWith("8,20 ± ") && R[0][9].includes("statistiche poco rappresentative") && R[0][9].includes("1 lettura con N = 0"), "strato 1: " + R[0]);
ok(R[1][3] === "1" && R[1][4] === "7,93 (s non definita)", "strato 2: " + R[1]);
ok((await page.textContent("#rpd-esclusioni")).includes("N = 0: 1 · Δ diverso dal passo: 1 · dati dello strumento mancanti: 0"), "esclusioni: " + await page.textContent("#rpd-esclusioni"));
if (process.env.SCREENSHOT) {
  await page.evaluate(() => document.getElementById("s-strati").scrollIntoView());
  await page.setViewportSize({ width: 1000, height: 1900 });
  await page.screenshot({ path: process.env.SCREENSHOT, fullPage: true });
  await page.setViewportSize({ width: 1000, height: 900 });
}

// aggiornamento: massa di incudine e guida cambiata → valori aggiornati
await page.fill("#strumento label:nth-child(9) input", "30");
C = await celle(); ok(C[6].riga === "Δ 0,2 m · m′ 42,0 kg" && C[6].valore !== "7,93", "m′ aggiornata: " + JSON.stringify(C[6]));
// passo non dichiarato: la lettura a 1,8 m si calcola, con avviso
await page.fill("#strumento label:nth-child(6) input", "");
C = await celle(); ok(C[7].valore !== "—", "passo non dichiarato: R_pd calcolata");
ok((await page.textContent("#avvisi")).includes("passo non dichiarato: e calcolata dall'intervallo tra le righe"), "avviso passo non dichiarato");
await page.fill("#strumento label:nth-child(6) input", "0,2");
// dati mancanti: massa di incudine e guida vuota
await page.fill("#strumento label:nth-child(9) input", "");
C = await celle();
ok(C[6].valore === "—" && C[6].riga === "manca: massa di incudine e guida", "dati mancanti: " + JSON.stringify(C[6]));
ok(C[2].riga === "N = 0: avanzamento senza colpi", "N = 0 resta con il suo motivo");
ok((await page.textContent("#rpd-esclusioni")).includes("dati dello strumento mancanti: 3"), "esclusioni per dati mancanti");
if (process.env.SCREENSHOT_DATI) await page.locator("#s-letture").screenshot({ path: process.env.SCREENSHOT_DATI });
// errori nei dati: sezione sospesa
await page.fill("#letture tbody tr:nth-child(3) td:nth-child(1) input", "0,1");
ok((await page.textContent("#rpd-tabella")).includes("disponibili quando i dati non hanno errori"), "sezione 7 sospesa con errori");
await page.fill("#letture tbody tr:nth-child(3) td:nth-child(1) input", "0,6");
// nulla salvato
const salvato = await page.evaluate(() => JSON.stringify(window.__soilsite.prova));
ok(!/"R_pd"|"Delta"|"mPrime"|"qd"|"rd"|"e":/.test(salvato), "nessun risultato nella prova");

ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok R_pd nel browser:", n, "controlli");
