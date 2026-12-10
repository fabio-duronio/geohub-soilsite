// Controllo nel browser di strati e assegnazione delle letture (richiede playwright-core e Chrome).
// Uso: node test/browser/strati.browser.mjs <cartella dell'app> [percorso di Chrome]
// Variabili facoltative: SCREENSHOT (schermata intera), SCREENSHOT_MENU (sezione letture con il menu aperto).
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

// esempio: letture a 0,2 (preforo), 0,4–0,8, rifiuto a 1,0, lettura a 1,4 (tratto 1,0–1,4 dal rifiuto); limite di strato a 1,2 m
await page.evaluate(() => {
  const p = window.__soilsite.prova;
  p.cantiere = "Esempio"; p.id = "DP1"; p.strumento.passo_m = 0.2;
  const L = (z, N, stato = "valida") => ({ z_m: z, N: stato === "valida" ? N : null, Nr: stato === "valida" ? 0 : null, stato });
  p.letture = [L(0.2, null, "preforo"), L(0.4, 3), L(0.6, 4), L(0.8, 5), L(1.0, null, "rifiuto"), L(1.4, 9), L(1.6, 10), L(1.8, 12)];
  p.strati = [
    { id: "1", z_da_m: 0, z_a_m: 1.2, natura: "limo argilloso", gamma_kN_m3: 18.5, gamma_sat_kN_m3: 19.5, note: "" },
    { id: "2", z_da_m: 1.2, z_a_m: 3.0, natura: "sabbia limosa", gamma_kN_m3: 19, gamma_sat_kN_m3: 20, note: "" }];
  p.falda.quota_m = 2.5;
  window.__soilsite.imposta(p);
});
const celle = async () => page.$$eval("#letture tbody td.strato", (td) => td.map((x) => x.textContent.trim()));
let c = await celle();
ok(c[0] === "—" && c[4] === "—", "preforo e rifiuto non assegnati");
ok(c[1] === "1 – limo argilloso0,2–0,4 m" && c[6] === "2 – sabbia limosa1,4–1,6 m", "assegnazione automatica e tratto: " + c);
ok(c[5].endsWith("1,0–1,4 m"), "tratto dopo il rifiuto, dalla profondità del rifiuto: " + c[5]);
const menu = "#letture tbody tr:nth-child(6) td.strato select";
ok(await page.isVisible(menu), "menu per la lettura a 1,4 m");
const opz = await page.$$eval(`${menu} option`, (o) => o.map((x) => x.textContent));
ok(JSON.stringify(opz) === JSON.stringify(["a cavallo: scegliere…", "sopra: 1 – limo argilloso", "sotto: 2 – sabbia limosa", "esclusa"]), "voci del menu: " + opz);
ok(await page.$eval(menu, (s) => s.classList.contains("da-scegliere")), "menu evidenziato finché non si sceglie");
let avv = await page.textContent("#avvisi");
ok(avv.includes("Lettura a 1,4 m: tratto 1,0–1,4 m a cavallo"), "avviso della lettura a cavallo");
ok((await page.textContent("#s-controlli")).includes("Dopo un rifiuto, il conteggio successivo riparte dalla profondità registrata del rifiuto."), "dichiarazione sul rifiuto nei Controlli");
ok(avv.includes("diverso dal passo"), "controllo di coerenza con il passo");
ok(!avv.includes("Lettura a 0,4 m"), "primo tratto dal fondo del preforo: nessun avviso");
ok((await page.textContent("#errori")).includes("Nessun errore"), "nessun errore bloccante");

// schermate: intera e sezione letture con il menu aperto (mostrato come elenco solo per la schermata)
if (process.env.SCREENSHOT) await page.screenshot({ path: process.env.SCREENSHOT, fullPage: true });
if (process.env.SCREENSHOT_MENU) {
  await page.$eval(menu, (s) => s.setAttribute("size", s.options.length));
  await page.locator("#s-letture").screenshot({ path: process.env.SCREENSHOT_MENU });
  await page.$eval(menu, (s) => s.removeAttribute("size"));
}

// scelta dello strato: dato dichiarato nella lettura, avviso tolto
await page.selectOption(menu, "2");
ok(await page.evaluate(() => window.__soilsite.prova.letture[5].assegnazione) === "2", "scelta salvata nella lettura");
ok(!(await page.textContent("#avvisi")).includes("a cavallo"), "avviso tolto dopo la scelta");
ok(!(await page.$eval(menu, (s) => s.classList.contains("da-scegliere"))), "menu non più evidenziato");
await page.selectOption(menu, "esclusa");
ok(await page.evaluate(() => window.__soilsite.prova.letture[5].assegnazione) === "esclusa", "scelta «esclusa»");
await page.selectOption(menu, "2");

// eliminazione dello strato 2: la scelta torna a null, con avviso
await page.click("#strati tbody tr:nth-child(2) button.x");
ok(await page.evaluate(() => window.__soilsite.prova.letture[5].assegnazione) === null, "scelta riportata a null");
avv = await page.textContent("#avvisi");
ok(avv.includes("Strato 2 eliminato: 1 lettura"), "avviso di eliminazione");
c = await celle(); ok(c[7] === "non assegnata1,6–1,8 m", "lettura fuori dagli strati: " + c[7]);
// nuovo strato: id senza duplicati; l'aggiunta azzera l'avviso di eliminazione
await page.click("#agg-strato");
ok(!(await page.textContent("#avvisi")).includes("eliminato"), "avviso di eliminazione azzerato dall'aggiunta");
ok(await page.evaluate(() => window.__soilsite.prova.strati.map((s) => s.id).join(",")) === "1,2", "nuovo id");
// modifica di un limite: la colonna Strato si aggiorna senza ridisegnare la tabella
await page.fill("#strati tbody tr:nth-child(1) td:nth-child(3) input", "1,5");
c = await celle(); ok(c[5] === "1 – limo argilloso1,0–1,4 m", "lettura a 1,4 m assegnata dopo la modifica del limite: " + c[5]);
// lettura resa non valida: la scelta viene tolta
await page.evaluate(() => { const p = window.__soilsite.prova; p.letture[5].assegnazione = "esclusa"; window.__soilsite.imposta(p); });
await page.fill("#strati tbody tr:nth-child(1) td:nth-child(3) input", "1");
await page.selectOption("#letture tbody tr:nth-child(6) td:nth-child(3) select", "mancante");
ok(await page.evaluate(() => window.__soilsite.prova.letture[5].assegnazione) === null, "assegnazione tolta per lettura non valida");
// resta solo l'errore atteso dello strato appena aggiunto e non completato (limite inferiore vuoto)
const err = await page.$$eval("#errori li", (li) => li.map((x) => x.textContent));
ok(err.length === 1 && err[0].includes("strati[1]: intervallo non valido"), "nessun errore sulle letture: " + err);

ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok strati nel browser:", n, "controlli");
