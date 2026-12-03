// Controllo nel browser delle statistiche per strato (richiede playwright-core e Chrome).
// Uso: node test/browser/statistiche.browser.mjs <cartella dell'app> [percorso di Chrome]
// Variabile facoltativa: SCREENSHOT (sezione «Statistiche per strato»).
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

// strato 1: n = 3 (< 5); strato 2: n = 6 (5 ≤ n < 10); strato 3: n = 12 (≥ 10), N fino a 45 → classi di ampiezza 5
await page.evaluate(() => {
  const p = window.__soilsite.prova;
  p.cantiere = "Esempio"; p.id = "DP1"; p.strumento.passo_m = 0.2;
  const L = (z, N, stato = "valida") => ({ z_m: z, N: stato === "valida" ? N : null, Nr: stato === "valida" ? 0 : null, stato });
  p.letture = [L(0.2, null, "preforo"), L(0.4, 3), L(0.6, 4), L(0.8, 5), L(1.0, null, "rifiuto"), L(1.2, 7),
    L(1.4, 8), L(1.6, 10), L(1.8, 9), L(2.0, 12), L(2.2, 11), L(2.4, 10),
    L(2.6, 18), L(2.8, 22), L(3.0, null, "mancante"), L(3.2, 25), L(3.4, 28), L(3.6, 31), L(3.8, 33),
    L(4.0, 35), L(4.2, 38), L(4.4, 36), L(4.6, 41), L(4.8, 44), L(5.0, 45)];
  p.strati = [
    { id: "1", z_da_m: 0, z_a_m: 1.1, natura: "limo argilloso", gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "" },  // 1,0–1,2 (dopo il rifiuto) a cavallo
    { id: "2", z_da_m: 1.1, z_a_m: 2.4, natura: "sabbia limosa", gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "" },
    { id: "3", z_da_m: 2.4, z_a_m: 5.0, natura: "ghiaia sabbiosa", gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "" }];
  window.__soilsite.imposta(p);
});
const righe = async () => page.$$eval("#stat-tabella tbody tr", (tr) => tr.map((r) => [...r.children].map((td) => td.textContent)));
// lettura a 1,2 m dopo il rifiuto a 1,0 m: tratto 1,0–1,2 m (riga precedente), a cavallo del limite a 1,1 m
ok((await page.textContent("#letture tbody tr:nth-child(6) td.strato .tratto")) === "1,0–1,2 m", "tratto dopo il rifiuto");
let R = await righe();
ok(R.length === 3, "tre strati in tabella");
ok(JSON.stringify(R[0]) === JSON.stringify(["1", "0,0–1,1", "limo argilloso", "3", "4,0", "4,0", "1,0", "3", "5", "statistiche poco rappresentative"]), "strato 1: " + R[0]);
// strato 2: 8, 10, 9, 12, 11, 10 → media 10,0; mediana 10,0; s = √2 ≈ 1,4
ok(JSON.stringify(R[1]) === JSON.stringify(["2", "1,1–2,4", "sabbia limosa", "6", "10,0", "10,0", "1,4", "8", "12", "numero di letture limitato"]), "strato 2: " + R[1]);
ok(R[2][3] === "12" && R[2][9] === "" && R[2][7] === "18" && R[2][8] === "45", "strato 3: " + R[2]);
ok((await page.textContent("#stat-esclusioni")).includes("a cavallo 1 · escluse 0 · non assegnate 0 · preforo 1 · rifiuto 1 · mancanti 1"), "riepilogo delle esclusioni");
const titoli = await page.$$eval(".isto h4", (h) => h.map((x) => x.textContent));
ok(titoli[0].includes("classi di ampiezza 1 colpo") && titoli[2].includes("classi di ampiezza 5 colpi"), "ampiezza delle classi dichiarata");
const classi3 = await page.$$eval(".isto:nth-child(3) .classe", (c) => c.map((x) => x.textContent));
ok(classi3[0] === "15–19" && classi3.at(-1) === "45–49", "classi di ampiezza 5 nello strato 3: " + classi3);
const conteggi3 = await page.$$eval(".isto:nth-child(3) .conteggio", (c) => c.reduce((t, x) => t + Number(x.textContent), 0));
ok(conteggi3 === 12, "nessuna lettura persa nell'istogramma");

if (process.env.SCREENSHOT) await page.locator("#s-statistiche").screenshot({ path: process.env.SCREENSHOT });

// la scelta su una lettura a cavallo cambia le statistiche
await page.selectOption("#letture tbody tr:nth-child(6) td.strato select", "2");
R = await righe(); ok(R[1][3] === "7" && R[1][9] === "numero di letture limitato", "lettura a 1,2 m scelta nello strato 2");
ok((await page.textContent("#stat-esclusioni")).includes("a cavallo 0"), "riepilogo aggiornato");
// soglia modificata: dato dichiarato salvato nella prova
await page.fill("#soglie label:nth-child(2) input", "7");
R = await righe(); ok(R[1][9] === "", "soglia «limitato» a 7: nessun avviso con n = 7");
ok(await page.evaluate(() => window.__soilsite.prova.impostazioni_statistiche.soglia_limitato) === 7, "soglia salvata nella prova");
await page.fill("#soglie label:nth-child(2) input", "2");
ok((await page.textContent("#errori")).includes("soglia"), "soglie incoerenti: errore");
ok((await page.textContent("#stat-tabella")).includes("Statistiche disponibili quando i dati non hanno errori"), "statistiche sospese con errori");
await page.fill("#soglie label:nth-child(2) input", "10");
// nessun risultato nel file salvato
const salvato = await page.evaluate(() => JSON.stringify(window.__soilsite.prova));
ok(!/"media"|"mediana"|"istogramma"|"esclusioni"/.test(salvato), "nessun risultato nella prova");

ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok statistiche nel browser:", n, "controlli");
