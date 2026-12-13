// Controllo nel browser dei valori nominali di classe (specifica approvata il 13/12/2026, claude/soilsite-classe-nominali-specifica.md).
// Uso: node test/browser/classi.browser.mjs <cartella dell'app> [percorso di Chrome]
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

const S = () => page.evaluate(() => ({ ...window.__soilsite.prova.strumento }));
const avvisi = () => page.$$eval("#avvisi li", (li) => li.map((x) => x.textContent));
const classe = () => page.locator("#strumento select").first();
// senza classe: pulsante disattivato, nessun massimo
ok(await page.isDisabled("#applica-classe"), "pulsante disattivato senza classe");
ok((await page.$$("#strumento .max-classe")).length === 0, "nessun massimo senza classe");
// campi inseriti a mano: il cambio di classe non li modifica
await page.evaluate(() => { const p = window.__soilsite.prova; Object.assign(p.strumento, { m_maglio_kg: 30, h_caduta_m: 0.5, A_punta_m2: 0.001, angolo_punta_deg: 90, passo_m: 0.2, m_aste_per_m_kg_m: 7, lunghezza_aste_m: 1, m_incudine_guida_kg: 20 }); window.__soilsite.imposta(p); });
await classe().selectOption("DPSH-B");
let s = await S();
ok(s.classe === "DPSH-B" && s.m_maglio_kg === 30 && s.h_caduta_m === 0.5 && s.A_punta_m2 === 0.001, "cambio di classe senza modifiche ai campi");
ok(!(await page.isDisabled("#applica-classe")), "pulsante attivo con classe");
const mx = await page.$$eval("#strumento .max-classe", (x) => x.map((y) => y.textContent));
ok(JSON.stringify(mx) === JSON.stringify(["max classe DPSH-B: 8 kg/m", "max classe DPSH-B: 30 kg"]), "massimi di classe: " + mx);
ok((await avvisi()).some((x) => x.startsWith("Massa del maglio 30 kg fuori dalla tolleranza della classe DPSH-B")), "avviso maglio fuori tolleranza");
ok((await avvisi()).some((x) => x.startsWith("Altezza di caduta 0,5 m fuori dalla tolleranza")), "avviso caduta fuori tolleranza");
// pulsante: solo maglio, caduta, area
await page.click("#applica-classe");
s = await S();
ok(s.m_maglio_kg === 63.5 && s.h_caduta_m === 0.75 && s.A_punta_m2 === 0.002, "valori nominali applicati");
ok(s.angolo_punta_deg === 90 && s.passo_m === 0.2 && s.m_aste_per_m_kg_m === 7 && s.lunghezza_aste_m === 1 && s.m_incudine_guida_kg === 20, "altri campi invariati");
ok(await page.inputValue("#strumento label:nth-of-type(2) input") === "63,5", "campo del maglio aggiornato a schermo");
ok(!(await avvisi()).some((x) => x.includes("fuori dalla tolleranza")), "nessun avviso con i valori nominali");
// AGI 1977: valori e avviso invariati; poi applicando la classe l'avviso AGI scompare
await page.click("text=Applica preset AGI 1977");
s = await S();
ok(s.preset === "AGI 1977" && s.m_maglio_kg === 73 && s.classe === null, "preset AGI invariato");
ok(!(await page.isHidden("#avviso-preset")) && !(await avvisi()).some((x) => x.includes("tolleranza")), "avviso AGI, nessun avviso di classe");
await classe().selectOption("DPSH-A"); await page.click("#applica-classe");
s = await S();
ok(s.preset === null && s.m_maglio_kg === 63.5 && s.h_caduta_m === 0.5 && s.A_punta_m2 === 0.0016 && await page.isHidden("#avviso-preset"), "classe dopo AGI: preset azzerato");
ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok classi nel browser:", n, "controlli");
