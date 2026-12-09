// Controllo nel browser del fattore C_N (specifica approvata il 09/12/2026, claude/soilsite-n1-specifica.md).
// Uso: node test/browser/cn.browser.mjs <cartella dell'app> [percorso di Chrome]
// Variabile facoltativa: SCREENSHOT (tabella delle letture).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join, normalize, extname, resolve } from "node:path";
import { chromium } from "playwright-core";
import { intestazioniN60NonAmmesse } from "../supporto/intestazioni.mjs";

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


// un solo strato γ = γsat = 20 kN/m³, falda non rilevata: σ′v0 = 20·z → 20, 50, 100, 200, 250, 300, 350 kPa
await page.evaluate(() => {
  const p = window.__soilsite.prova; p.cantiere = "Esempio"; p.id = "DP1";
  Object.assign(p.strumento, { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2 });
  p.strati = [{ id: "1", z_da_m: 0, z_a_m: 20, natura: "sabbia", gamma_kN_m3: 20, gamma_sat_kN_m3: 20, note: "" }];
  p.falda.non_rilevata = true;
  const L = (z, stato = "valida") => ({ z_m: z, N: stato === "valida" ? 5 : null, Nr: stato === "valida" ? 0 : null, stato });
  p.letture = [L(1), L(2.5, "mancante"), L(5), L(10, "rifiuto"), L(12.5), L(15, "mancante"), L(17.5)];
  window.__soilsite.imposta(p);
});
const intest = await page.$$eval("#letture thead th", (th) => th.map((x) => x.textContent));
ok(intest.includes("C_N (bozza)"), "intestazione: " + intest);
ok(intest.indexOf("C_N (bozza)") === intest.indexOf("σ′v0 (kPa)") + 1, "C_N subito dopo σ′v0: " + intest);
ok(intestazioniN60NonAmmesse(intest).length === 0 && !intest.some((h) => /^N1/.test(h)), "nessuna colonna N1 né N60/(N1)60 non ammessa: " + intest);
const celle = () => page.$$eval("#letture tbody td.cn", (td) => td.map((x) => x.textContent));
const titoli = () => page.$$eval("#letture tbody td.cn", (td) => td.map((x) => x.title));
const avvisi = () => page.$$eval("#letture tbody td.cn", (td) => td.map((x) => x.classList.contains("cn-avviso")));
let C = await celle();
ok(JSON.stringify(C) === JSON.stringify(["1,700", "1,414", "1,000", "0,707", "0,632", "0,577", "—"]), "valori: " + JSON.stringify(C));
ok(JSON.stringify(await avvisi()) === JSON.stringify([false, false, false, false, true, true, false]), "avvisi: " + JSON.stringify(await avvisi()));
let T = await titoli();
ok(T[3] === "" && T[4].includes("200 kPa") && T[5].includes("Youd & Idriss 2001, p. 300"), "titoli con avviso: " + JSON.stringify(T));
ok(T[6].includes("300 kPa") && T[6].includes("eq. 9"), "motivo oltre 300 kPa: " + T[6]);
const d = await page.textContent("#cn-dichiarazione");
ok(d.includes("C_N in bozza: applicato solo a N60,E per (N1)60,E; non è un parametro di progetto"), "dichiarazione: " + d);
ok(d.includes("Youd & Idriss (2001)") && d.includes("eq. 9") && d.includes("falda al momento della prova"), "fonte nella dichiarazione: " + d);

// falda non dichiarata: «—» con motivo, mai 0
await page.evaluate(() => { const p = window.__soilsite.prova; p.falda.non_rilevata = false; window.__soilsite.imposta(p); });
C = await celle(); T = await titoli();
ok(C.every((x) => x === "—") && T.every((x) => x === "σ′v0 non calcolata: falda non dichiarata"), "falda non dichiarata: " + JSON.stringify([C, T]));
// falda a 5 m: z = 12,5 m → σ′v0 = 250 − 9,81·7,5 = 176,425 kPa → C_N = 0,753, senza avviso
await page.evaluate(() => { const p = window.__soilsite.prova; p.falda.quota_m = 5; window.__soilsite.imposta(p); });
C = await celle(); ok(C[4] === "0,753" && !(await avvisi())[4], "falda a 5 m: " + JSON.stringify(C));

if (process.env.SCREENSHOT) await page.locator("#s-letture").screenshot({ path: process.env.SCREENSHOT });

// nulla salvato, niente in stampa
const salvato = await page.evaluate(() => JSON.stringify(window.__soilsite.prova));
ok(!/C_N|"cn/.test(salvato), "C_N non salvato nella prova");
await page.evaluate(() => window.__soilsite.preparaStampa());
const st = await page.textContent("#stampa");
ok(!st.includes("C_N") && !st.includes("Youd"), "C_N escluso dalla stampa");

ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok cn nel browser:", n, "controlli");
