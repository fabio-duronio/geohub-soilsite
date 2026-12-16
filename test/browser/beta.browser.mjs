// Controllo nel browser del coefficiente β (specifica approvata il 08/12/2026, claude/soilsite-beta-specifica.md).
// Uso: node test/browser/beta.browser.mjs <cartella dell'app> [percorso di Chrome]
// Variabile facoltativa: SCREENSHOT (sezione Strumento).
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

// strumento vuoto: β non calcolata, motivo esplicito, dicitura sempre visibile
const riquadro = () => page.textContent("#beta");
let t = await riquadro();
ok(t.includes("β non calcolata") && t.includes("manca: massa del maglio, altezza di caduta, area della punta, passo di misura"), "β senza dati: " + t);
ok(t.includes("coefficiente di normalizzazione energetica DP/SPT, metodo di Pasqualini (1983), Tav. 11.2") && t.includes("N_SPT,eq è un valore normalizzato, non una misura SPT"), "dicitura");
ok(t.includes("EN ISO 22476-2") && t.includes("AGI 1977, §8.1"), "riferimenti");
ok(t.includes("63,5 kg") && t.includes("0,76 m") && t.includes("51 mm") && t.includes("0,30 m"), "SPT di riferimento: " + t);

// DPSH-B inserita dai campi
const campo = (etichetta) => page.locator("#strumento label", { hasText: etichetta }).locator("input");
await campo("Massa del maglio").fill("63,5");
await campo("Altezza di caduta").fill("0,75");
await campo("Area della punta").fill("0,002");
t = await riquadro(); ok(t.includes("manca: passo di misura"), "manca solo il passo: " + t);
await campo("Passo di misura").fill("0,2");
t = await riquadro();
ok(t.includes("β = 1,512"), "β DPSH-B: " + t);
ok(t.includes("233,6 kJ/m²") && t.includes("231,8 kJ/m²"), "lavoro specifico DP e SPT: " + t);
// le masse delle aste non cambiano β (convenzione C1)
await campo("Massa aste per metro").fill("8");
await campo("Massa incudine e guida").fill("30");
ok((await riquadro()).includes("β = 1,512"), "C1: masse non incluse");
// preset AGI 1977
await page.click("text=Applica preset AGI 1977");
ok((await riquadro()).includes("β = 1,143"), "preset AGI 1977: " + await riquadro());
// valore non valido
await campo("Area della punta").fill("0");
ok((await riquadro()).includes("manca: area della punta"), "area nulla");
await campo("Area della punta").fill("0,002");

if (process.env.SCREENSHOT) await page.locator("#s-strumento").screenshot({ path: process.env.SCREENSHOT });

// nulla salvato, niente in stampa, nessuna colonna nelle letture
await page.evaluate(() => {
  const p = window.__soilsite.prova; p.cantiere = "Esempio"; p.id = "DP1";
  p.letture = [{ z_m: 0.3, N: 5, Nr: 0, stato: "valida" }, { z_m: 0.6, N: 6, Nr: 0, stato: "valida" }];
  window.__soilsite.imposta(p);
});
ok((await riquadro()).includes("β = "), "β dopo il ricaricamento");
const salvato = await page.evaluate(() => JSON.stringify(window.__soilsite.prova));
ok(!/beta|"β"/.test(salvato), "β non salvata nella prova");
const intest = await page.$$eval("#letture thead tr:last-child th", (th) => th.map((x) => x.textContent).join("|"));
ok(!intest.includes("β"), "nessuna colonna β: " + intest);
await page.evaluate(() => window.__soilsite.preparaStampa());
const st = await page.textContent("#stampa");
ok(st.includes("β (Pasqualini 1983; SPT di riferimento AGI 1977)") && st.includes("normalizzazione energetica"), "β e dicitura nel rapporto (v1.0.4)");

ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok beta nel browser:", n, "controlli");
