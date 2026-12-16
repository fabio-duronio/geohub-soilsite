// Avviso non bloccante sul formato della data della prova (v1.0.3, M5). Uso: node test/browser/data.browser.mjs <cartella dell'app> [percorso di Chrome]
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join, normalize, extname, resolve } from "node:path";
import { chromium } from "playwright-core";
import { intestazioniN60NonAmmesse } from "../supporto/intestazioni.mjs";
import { passo } from "../supporto/vista.mjs";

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

const campo = page.locator("#prova label", { hasText: "Data della prova" }).locator("input");
const nota = () => page.textContent("#avviso-data");
ok((await nota()) === "", "campo vuoto: nessun avviso");
await campo.fill("dicembre 2026");
ok((await nota()).includes("non riconosciuto") && (await nota()).includes("AAAA-MM-GG"), "formato libero: avviso");
await campo.fill("31/04/2025");
ok((await nota()).includes("non esistente"), "data inesistente: avviso");
await campo.fill("29/01/2025");
ok((await nota()) === "", "GG/MM/AAAA: nessun avviso");
await campo.fill("2026-12-01");
ok((await nota()) === "", "AAAA-MM-GG: nessun avviso");
// non bloccante e non salvato diversamente: il testo resta quello inserito
await campo.fill("dicembre 2026");
ok(await page.evaluate(() => window.__soilsite.prova.data_prova) === "dicembre 2026", "testo conservato come inserito");
// accessibilità: l'avviso è annunciato dai lettori di schermo quando cambia
ok(await page.getAttribute("#avviso-data", "role") === "status" && await page.getAttribute("#avviso-data", "aria-live") === "polite", "avviso con role=status e aria-live=polite");
// apertura di un file con data in altro formato o inesistente: l'avviso si aggiorna, il testo resta quello del file
await page.evaluate(() => { const p = window.__soilsite.prova; p.data_prova = "31/04/2025"; window.__soilsite.imposta(p); });
ok((await nota()).includes("non esistente"), "file con data inesistente: avviso");
await page.evaluate(() => { const p = window.__soilsite.prova; p.data_prova = "2026-12-01"; window.__soilsite.imposta(p); });
ok((await nota()) === "", "file con data valida: nessun avviso");
await page.evaluate(() => { const p = window.__soilsite.prova; p.data_prova = "dicembre 2026"; window.__soilsite.imposta(p); });
ok((await nota()).includes("non riconosciuto") && await page.evaluate(() => window.__soilsite.prova.data_prova) === "dicembre 2026", "file con data libera: avviso e testo conservato");
// l'avviso non compare nella stampa: prova valida (stampa non bloccata), data inesistente e data libera
const stampaCon = (data) => page.evaluate((dt) => {
  const p = window.__soilsite.prova; p.cantiere = "Esempio"; p.id = "DP1"; p.data_prova = dt;
  Object.assign(p.strumento, { classe: "DPSH-A", m_maglio_kg: 63.5, h_caduta_m: 0.5, A_punta_m2: 0.0016, angolo_punta_deg: 60, passo_m: 0.3,
    m_aste_per_m_kg_m: 4.6, lunghezza_aste_m: 1, m_incudine_guida_kg: 18, E_R_percento: 80, E_R_origine: "dichiarato", E_R_motivazione: "assunto" });
  p.letture = [0.3, 0.6, 0.9].map((z, k) => ({ z_m: z, N: 5 + k, Nr: 0, stato: "valida" }));
  p.strati = [{ id: "1", z_da_m: 0, z_a_m: 1, natura: "sabbia", gamma_kN_m3: 18, gamma_sat_kN_m3: 19, note: "" }];
  p.falda.non_rilevata = true;
  window.__soilsite.imposta(p);
  const bloccata = window.__soilsite.preparaStampa();
  return { bloccata, testo: document.querySelector("#stampa").textContent };
}, data);
for (const dt of ["31/04/2025", "dicembre 2026"]) {
  const r = await stampaCon(dt);
  ok(!r.bloccata && r.testo.includes("Data della prova"), `stampa generata con data «${dt}»: ${r.bloccata}`);
  ok(r.testo.includes(dt) && !r.testo.includes("non esistente nel calendario") && !r.testo.includes("formato non riconosciuto"), `data «${dt}» stampata come inserita, senza avviso`);
}
ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok data nel browser:", n, "controlli");
