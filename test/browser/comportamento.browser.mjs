// Controllo nel browser del comportamento per strato (v1.1, A5).
// Uso: node test/browser/comportamento.browser.mjs <cartella dell'app> [percorso di Chrome]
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
const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
const errori = []; page.on("pageerror", (e) => errori.push(e.message));
page.on("response", (r) => r.status() >= 400 && !r.url().endsWith("/favicon.ico") && errori.push(`${r.status()} ${r.url()}`));
page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errori.push(m.text()));
await page.addInitScript(() => { window.print = () => {}; });
await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// Comportamento per strato (v1.1, A5): menu, motivazione, via di M, salvataggio nel file e rapporto.
await page.selectOption("#tipo-prova", "CPTM");
await page.evaluate(() => {
  const p = window.__soilsite.prova; p.id = "A5";
  Object.assign(p.strumento, { tipo_punta: "con_manicotto", unita: "MPa" });
  p.strati = [{ id: "1", z_da_m: 0, z_a_m: 4, natura: "sabbia limosa", gamma_kN_m3: 18, gamma_sat_kN_m3: 20, note: "", compressibilita: "media", OCR: 1,
    alfa_M: 2, alfa_M_origine: "da_letteratura", alfa_M_motivazione: "caso interno" }];
  p.falda = { quota_m: null, non_rilevata: true, note: "" };
  p.letture = [{ z_m: 1, qc: 5, fs: null, stato: "valida" }];
  window.__soilsite.imposta(p);
});
const sel = 'select.comportamento[data-strato="1"]', mot = 'input.comportamento-motivazione[data-strato="1"]';
const M = () => page.$eval("#cptm-letture tbody td.m", (td) => td.textContent);
const strato = () => page.evaluate(() => window.__soilsite.prova.strati[0]);
ok((await page.$eval(sel, (s) => s.selectedOptions[0].textContent)) === "Automatico (coesivo)" && !(await page.isVisible(mot)), "automatico, motivazione nascosta");
ok((await M()) === "10,0", "M coesivi = α·q_c: " + await M());
ok(!("comportamento" in (await strato())), "nessun campo nel file con «Automatico»");
await page.selectOption(sel, "sabbioso");
ok((await page.isVisible(mot)) && (await M()) === "—", "senza motivazione: M «—»");
await page.fill(mot, "fini non plastici");
ok((await M()) !== "—" && (await M()) !== "10,0", "M delle sabbie: " + await M());
ok((await strato()).comportamento === "sabbioso" && (await strato()).comportamento_motivazione === "fini non plastici", "salvati nello strato");
await page.click("#stampa-avvia");
const testo = await page.textContent("body");
ok(testo.includes("Motivazione del comportamento") && testo.includes("fini non plastici"), "scelta e motivazione nel rapporto");
await page.evaluate(() => window.__soilsite.imposta(window.__soilsite.prova));
await page.selectOption(sel, "");
ok(!("comportamento" in (await strato())) && !("comportamento_motivazione" in (await strato())) && (await M()) === "10,0", "ritorno ad automatico");
ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok comportamento nel browser:", n, "controlli");
