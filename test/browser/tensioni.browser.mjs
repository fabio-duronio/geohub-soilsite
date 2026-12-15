// Controllo nel browser delle tensioni verticali σv0, u0, σ′v0 per lettura (specifica approvata il 08/12/2026).
// Uso: node test/browser/tensioni.browser.mjs <cartella dell'app> [percorso di Chrome]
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

// caso interno della specifica: strati 0–2 m (γ 18, γsat 19) e 2–5 m (γ 17, γsat 20), falda a 1,5 m
await page.evaluate(() => {
  const p = window.__soilsite.prova;
  p.cantiere = "Esempio"; p.id = "DP1";
  const L = (z, N, stato = "valida") => ({ z_m: z, N: stato === "valida" ? N : null, Nr: stato === "valida" ? 0 : null, stato });
  p.letture = [L(0.2, null, "preforo"), L(1.0, 4), L(2.0, null, "rifiuto"), L(3.0, 7), L(5.2, 9)];
  p.strati = [
    { id: "1", z_da_m: 0, z_a_m: 2, natura: "limo", gamma_kN_m3: 18, gamma_sat_kN_m3: 19, note: "" },
    { id: "2", z_da_m: 2, z_a_m: 5, natura: "sabbia", gamma_kN_m3: 17, gamma_sat_kN_m3: 20, note: "" }];
  p.falda.quota_m = 1.5;
  window.__soilsite.imposta(p);
});
const intest = await page.$$eval("#letture thead tr:last-child th", (th) => th.map((x) => x.textContent));
for (const h of ["σv0 (kPa)", "u0 (kPa)", "σ′v0 (kPa)"]) ok(intest.includes(h), "intestazione " + h + ": " + intest);
ok(intest.indexOf("σ′v0 (kPa)") < intest.indexOf("R_pd (MPa) – bozza"), "tensioni prima di R_pd");
const celle = () => page.$$eval("#letture tbody tr", (tr) => tr.map((r) => [...r.querySelectorAll("td.tens")].map((td) => td.textContent)));
const titoli = () => page.$$eval("#letture tbody tr", (tr) => tr.map((r) => [...r.querySelectorAll("td.tens")].map((td) => td.title)));
let C = await celle();
ok(C.length === 5 && C.every((c) => c.length === 3), "tre celle per riga: " + JSON.stringify(C));
ok(JSON.stringify(C[0]) === JSON.stringify(["3,6", "0,0", "3,6"]), "preforo a 0,2 m: " + C[0]);
ok(JSON.stringify(C[2]) === JSON.stringify(["36,5", "4,9", "31,6"]), "rifiuto a 2,0 m: " + C[2]);
ok(JSON.stringify(C[3]) === JSON.stringify(["56,5", "14,7", "41,8"]), "z = 3,0 m: " + C[3]);
ok(JSON.stringify(C[4]) === JSON.stringify(["—", "—", "—"]), "oltre l'ultimo strato: " + C[4]);
ok((await titoli())[4][0].includes("oltre l'ultimo strato"), "motivo nel dettaglio della cella");
ok((await page.textContent("#avvisi")).includes("oltre l'ultimo strato"), "avviso nei controlli");
ok((await page.textContent("#s-letture")).includes("9,81 kN/m³"), "dichiarazione della convenzione sotto le letture");

// γsat modificato in tabella: valori aggiornati
await page.fill("#strati tbody tr:nth-child(2) td:nth-child(7) input", "21");
C = await celle(); ok(C[3][0] === "57,5", "σv0 aggiornata: " + C[3]);
// γsat < γ: errore bloccante del calcolo
await page.fill("#strati tbody tr:nth-child(2) td:nth-child(7) input", "16");
C = await celle(); ok(C.every((c) => c.join() === "—,—,—"), "nessun valore con γsat < γ: " + JSON.stringify(C));
ok((await page.textContent("#avvisi")).includes("γsat < γ"), "motivo del blocco tra gli avvisi");
await page.fill("#strati tbody tr:nth-child(2) td:nth-child(7) input", "20");

// falda non dichiarata, poi «non rilevata»
await page.fill("#falda input[type=text]", "");
C = await celle(); ok(C[3][0] === "53,0" && C[3][1] === "—" && C[3][2] === "—", "falda vuota: " + C[3]);
ok((await page.textContent("#avvisi")).includes("Falda non dichiarata"), "avviso falda non dichiarata");
await page.check("#falda-non-rilevata");
C = await celle(); ok(JSON.stringify(C[3]) === JSON.stringify(["53,0", "0,0", "53,0"]), "falda non rilevata: " + C[3]);
ok(await page.isDisabled("#falda input[type=text]"), "quota disattivata con «non rilevata»");
ok(await page.evaluate(() => window.__soilsite.prova.falda.non_rilevata === true && window.__soilsite.prova.falda.quota_m === null), "stato nel modello");
await page.uncheck("#falda-non-rilevata");
ok(!(await page.isDisabled("#falda input[type=text]")), "quota di nuovo modificabile");
await page.fill("#falda input[type=text]", "1,5");

// stampa: colonne nella tabella delle letture
await page.evaluate(() => window.__soilsite.preparaStampa());
const st = await page.textContent("#stampa");
ok(st.includes("σ′v0 (kPa)") && st.includes("41,8"), "colonne e valori in stampa");
// nulla salvato
const salvato = await page.evaluate(() => JSON.stringify(window.__soilsite.prova));
ok(!/"sigma_v0"|"u0"|"sigma_v0_eff"/.test(salvato), "nessun risultato nella prova");

ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok tensioni nel browser:", n, "controlli");
