// Controllo nel browser dell'importazione (richiede playwright-core e Chrome).
// Uso: node test/browser/importa.browser.mjs <cartella dell'app> [percorso di Chrome]
// Avvia un server statico locale temporaneo sulla cartella e lo chiude alla fine.
import assert from "node:assert/strict";
import { writeFileSync, mkdtempSync, readFileSync } from "node:fs";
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
const errori = []; page.on("pageerror", (e) => errori.push(e.message));
// le risorse mancanti si controllano per indirizzo: la sola favicon.ico, chiesta dal browser, è tollerata
page.on("response", (r) => r.status() >= 400 && !r.url().endsWith("/favicon.ico") && errori.push(`${r.status()} ${r.url()}`));
page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errori.push(m.text()));
await page.goto(url);
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

await page.click("#apri-import");
ok(await page.isVisible("#import"), "riquadro aperto");
ok(await page.isDisabled("#import-esegui"), "Importa disattivato senza testo");

// errore: N decimale → nessuna importazione possibile
await page.fill("#import-testo", "z\tN\n0,2\t3,5\n");
ok((await page.textContent("#import-errori")).includes("Riga 2"), "errore con numero di riga");
ok(await page.isDisabled("#import-esegui"), "Importa disattivato con errori");

// separatore «,»
await page.fill("#import-testo", "0.2,3\n");
ok((await page.textContent("#import-errori")).includes("«;»"), "separatore «,» segnalato");

// testo corretto, lista vuota: import diretto
await page.fill("#import-testo", "Profondità\tN\n0,2\tP\n0,4\t3\n0,6\t\n0,8\tR\n1,0\t12\n");
ok((await page.$$("#import-anteprima tbody tr")).length === 5, "anteprima di 5 righe");
ok((await page.textContent("#import-esegui")).includes("5 letture (intestazione saltata)"), "etichetta del pulsante");
await page.click("#import-esegui");
ok(await page.isHidden("#import"), "riquadro chiuso dopo l'importazione");
let L = await page.evaluate(() => window.__soilsite.prova.letture);
ok(L.length === 5 && L[1].N === 3 && L[0].stato === "preforo" && L[2].stato === "mancante" && L[3].stato === "rifiuto", "letture importate");
ok((await page.textContent("#errori")).includes("Nessun errore"), "controlli del modello superati");
ok((await page.$$("#letture tbody tr")).length === 5, "tabella delle letture aggiornata");

// sostituzione con conferma, da file CSV con «;»
const dir = mkdtempSync(join(tmpdir(), "soilsite-"));
const csv = join(dir, "prova.csv"); writeFileSync(csv, "\uFEFFz;N\r\n0,3;4\r\n0,6;7\r\n");
await page.click("#apri-import");
await page.setInputFiles("#import-file", csv);
// attesa della lettura asincrona del file (senza waitForFunction, che la CSP della pagina blocca)
await page.locator("#import-anteprima tbody tr").first().waitFor({ timeout: 5000 }).catch(() => {});
ok((await page.$$("#import-anteprima tbody tr")).length === 2, "anteprima dal file CSV");
await page.click("#import-esegui");
ok(await page.isVisible("#import-conferma"), "richiesta di conferma");
ok((await page.textContent("#import-conferma")).includes("5 letture presenti"), "testo della conferma");
L = await page.evaluate(() => window.__soilsite.prova.letture);
ok(L.length === 5, "nessuna modifica prima della conferma");
await page.click("#import-esegui");
L = await page.evaluate(() => window.__soilsite.prova.letture);
ok(L.length === 2 && L[0].z_m === 0.3 && L[1].N === 7, "letture sostituite dopo la conferma");

// Annulla non modifica nulla
await page.click("#apri-import");
await page.fill("#import-testo", "0,2\t9\n");
await page.click("#import-annulla");
L = await page.evaluate(() => window.__soilsite.prova.letture);
ok(L.length === 2 && L[0].N === 4, "Annulla lascia le letture invariate");

// con rivestimento: tre colonne
await page.check("#strumento input[type=checkbox]");
await page.click("#apri-import");
ok((await page.textContent("#import-guida")).includes("Nr"), "guida con Nr");
await page.fill("#import-testo", "0,3\t4\t2\n0,6\tP\t\n");
await page.click("#import-esegui"); await page.click("#import-esegui");
L = await page.evaluate(() => window.__soilsite.prova.letture);
ok(L.length === 2 && L[0].Nr === 2 && L[1].Nr === null, "Np e Nr importati");
ok((await page.textContent("#errori")).includes("Nessun errore"), "controlli del modello superati con rivestimento");

ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await page.setViewportSize({ width: 1000, height: 900 });
await page.click("#apri-import"); await page.fill("#import-testo", "z\tNp\tNr\n0,3\t4\t2\n0,6\t3,5\t1\n");
await page.screenshot({ path: process.env.SCREENSHOT ?? join(dir, "importa.png"), fullPage: true });
await browser.close(); server.close();
console.log("ok importa nel browser:", n, "controlli");
