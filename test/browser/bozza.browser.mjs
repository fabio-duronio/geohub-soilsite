// Controllo nel browser di B03: bozza locale e avviso all'uscita (specifica del 08/12/2026).
// Uso: node test/browser/bozza.browser.mjs <cartella dell'app> [percorso di Chrome]
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs";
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
const url = `http://127.0.0.1:${server.address().port}/index.html`;
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage();
page.on("dialog", (d) => d.accept()); // eventuale richiesta di conferma all'uscita durante il ricaricamento
const errori = []; page.on("pageerror", (e) => errori.push(e.message));
page.on("response", (r) => r.status() >= 400 && !r.url().endsWith("/favicon.ico") && errori.push(`${r.status()} ${r.url()}`));
page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errori.push(m.text()));
await page.goto(url);
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const esce = () => page.evaluate(() => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });

// apertura senza bozza: nessun avviso, nessuna richiesta all'uscita
ok(await page.isHidden("#bozza"), "nessun avviso di ripristino");
ok(!(await esce()), "app appena aperta: nessuna richiesta all'uscita");

// lavoro incompleto (N da inserire), poi ricaricamento: tutto ripristinato con avviso
await page.fill("#prova label:nth-child(2) input", "DP7");
await page.click("#agg-lettura");
ok(await esce(), "modifiche non salvate: richiesta all'uscita");
await page.reload();
const p = await page.evaluate(() => window.__soilsite.prova);
ok(p.id === "DP7" && p.letture.length === 1 && p.letture[0].N === null, "prova incompleta ripristinata");
ok(await page.isVisible("#bozza") && (await page.textContent("#bozza")).includes("Ripristinato"), "avviso di ripristino");
ok((await page.inputValue("#prova label:nth-child(2) input")) === "DP7", "interfaccia ridisegnata");
ok((await page.textContent("#errori")).includes("N da inserire"), "controlli sul lavoro ripristinato");
ok(await esce(), "dopo il ripristino il lavoro risulta ancora non salvato su file");

// salvataggio su file: nessuna richiesta all'uscita; ricaricando la bozza resta «salvata»
await page.fill("#letture tbody tr:nth-child(1) td:nth-child(2) input", "6");
const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#salva")]);
ok(dl.suggestedFilename() === "DP7.soilsite.json", "file salvato");
ok(!(await esce()), "dopo il salvataggio: nessuna richiesta all'uscita");
await page.reload();
ok(!(await esce()), "ricaricato dopo il salvataggio: nessuna richiesta all'uscita");
await page.fill("#prova label:nth-child(1) input", "Cantiere X");
ok(await esce(), "nuova modifica: richiesta all'uscita");

// apertura di un file: diventa il riferimento «salvato»
const dir = mkdtempSync(join(tmpdir(), "soilsite-")), f = join(dir, "x.soilsite.json");
const q = await page.evaluate(() => window.__soilsite.prova); q.id = "DP8"; writeFileSync(f, JSON.stringify(q));
await page.setInputFiles("#file", f);
await page.waitForFunction(() => window.__soilsite.prova.id === "DP8"); // lettura del file asincrona
ok((await page.evaluate(() => window.__soilsite.prova.id)) === "DP8" && !(await esce()), "file aperto: nessuna richiesta all'uscita");

// scarta: conferma in due tempi, poi prova nuova e nessuna bozza al ricaricamento
await page.fill("#prova label:nth-child(1) input", "Cantiere Y");
await page.reload();
ok(await page.isVisible("#bozza"), "avviso di ripristino");
await page.click("#bozza-scarta");
ok((await page.evaluate(() => window.__soilsite.prova.id)) === "DP8" && (await page.textContent("#bozza")).includes("Premi di nuovo"), "primo clic: chiede conferma");
await page.click("#bozza-scarta");
ok((await page.evaluate(() => window.__soilsite.prova.id)) === "" && await page.isHidden("#bozza"), "secondo clic: prova nuova");
await page.reload();
ok((await page.evaluate(() => window.__soilsite.prova.id)) === "" && await page.isHidden("#bozza"), "dopo lo scarto nessun ripristino");

// bozza illeggibile: ignorata, app vuota, nessun errore
await page.evaluate(() => localStorage.setItem("geohub-soilsite:bozza", "{rotta"));
await page.reload();
ok((await page.evaluate(() => window.__soilsite.prova.letture.length)) === 0 && await page.isHidden("#bozza"), "bozza illeggibile ignorata");

ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok bozza nel browser:", n, "controlli");
