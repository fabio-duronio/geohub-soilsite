// Controllo nel browser dell'esportazione CSV (v1.0.4, voce 4; richiede playwright-core e Chrome).
// Uso: node test/browser/csv.browser.mjs <cartella dell'app> [percorso di Chrome]
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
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
const origine = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ viewport: { width: 1000, height: 900 }, acceptDownloads: true });
const errori = [], esterne = [];
page.on("pageerror", (e) => errori.push(e.message));
page.on("request", (r) => !r.url().startsWith(origine) && !r.url().startsWith("data:") && esterne.push(r.url()));
page.on("response", (r) => r.status() >= 400 && !r.url().endsWith("/favicon.ico") && errori.push(`${r.status()} ${r.url()}`));
page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errori.push(m.text()));
await page.goto(`${origine}/index.html`);
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
await page.evaluate(() => {
  const p = window.__soilsite.prova;
  p.id = "DP 1"; Object.assign(p.strumento, { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2, m_aste_per_m_kg_m: 6, lunghezza_aste_m: 1, m_incudine_guida_kg: 18,
    E_R_percento: 60, E_R_origine: "dichiarato", E_R_motivazione: "prova; con punto e virgola" });
  p.letture = [0.2, 0.4, 0.6, 0.8, 1.0, 1.2].map((z, i) => ({ z_m: z, N: 3 + i, Nr: 0, stato: "valida" }));
  p.strati = [{ id: "1", z_da_m: 0, z_a_m: 1.2, natura: "sabbia; limosa", gamma_kN_m3: 18, gamma_sat_kN_m3: 20, note: "", caso_E: "con_fini" }];
  p.falda.quota_m = 0.5;
  window.__soilsite.imposta(p);
});
const atteso = await page.evaluate(async () => { const m = await import("./modello/csv.js"); const p = window.__soilsite.prova; return { l: m.csvLetture(p), s: m.csvStrati(p) }; });
for (const [id, tipo, testo] of [["#csv-letture", "letture", atteso.l], ["#csv-strati", "strati", atteso.s]]) {
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click(id)]);
  ok(dl.suggestedFilename() === `DP_1_${tipo}_SoilSite-1.1.0.csv`, "nome del file: " + dl.suggestedFilename());
  const b = readFileSync(await dl.path());
  ok(b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf, `${tipo}: BOM UTF-8`);
  ok(b.subarray(3).toString("utf8") === testo, `${tipo}: contenuto uguale a modello/csv.js`);
}
ok(atteso.l.includes('"1 – sabbia; limosa"') && atteso.l.split("\r\n")[atteso.l.split("\r\n").findIndex((r) => r.startsWith("z (m);")) + 1].split(";")[0] === "0,20", "testo con «;» tra virgolette, virgola decimale");
// stesso valore a schermo e nel CSV (R_pd della seconda lettura)
const schermo = await page.$eval("#letture tbody tr:nth-child(2) td.rpd .valore", (e) => e.textContent);
const campi = (r) => r.match(/("([^"]|"")*"|[^;]*)(;|$)/g).map((c) => c.replace(/;$/, ""));
const L = atteso.l.split("\r\n"), H = L.findIndex((r) => r.startsWith("z (m);"));
ok(campi(L[H + 2])[campi(L[H]).indexOf("R_pd (MPa)")] === schermo, "R_pd: CSV uguale allo schermo (" + schermo + ")");
// con errori nei dati l'esportazione è bloccata con il motivo
await page.fill("#letture tbody tr:nth-child(3) td:nth-child(1) input", "0,1");
let scaricati = 0; page.on("download", () => scaricati++);
await page.click("#csv-letture"); await page.waitForTimeout(300);
ok(scaricati === 0 && (await page.textContent("#stampa-messaggio")).startsWith("Esportazione CSV non disponibile"), "CSV bloccato con errori");
ok(!/csv|CSV/.test(await page.evaluate(() => JSON.stringify(window.__soilsite.prova))), "nulla salvato nella prova");
ok(esterne.length === 0, "nessuna richiesta esterna: " + esterne.join(" | "));
ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok csv nel browser:", n, "controlli");
