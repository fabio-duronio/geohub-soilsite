// Controllo nel browser di Dr = √[(N1)60,E / 60] in bozza (specifica approvata il 10/12/2026, claude/soilsite-dr-specifica.md).
// Uso: node test/browser/dr.browser.mjs <cartella dell'app> [percorso di Chrome]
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

// DPSH-B, E_R 60 %; γ = γsat = 20 kN/m³, falda non rilevata: σ′v0 = 4, 50, 100, 260, 350, 100, 100 kPa
await page.evaluate(() => {
  const p = window.__soilsite.prova; p.cantiere = "Esempio"; p.id = "DP1";
  Object.assign(p.strumento, { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2,
    E_R_percento: 60, E_R_origine: "misurato", E_R_motivazione: "certificato di taratura n. 1" });
  p.strati = [{ id: "1", z_da_m: 0, z_a_m: 25, natura: "sabbia", gamma_kN_m3: 20, gamma_sat_kN_m3: 20, note: "" }];
  p.falda.non_rilevata = true;
  const L = (z, N, stato = "valida") => ({ z_m: z, N: stato === "valida" ? N : null, Nr: stato === "valida" ? 0 : null, stato });
  p.letture = [L(0.2, 10), L(2.3, null, "mancante"), L(2.5, 10), L(4.8, null, "mancante"), L(5.0, 10),
    L(12.8, null, "mancante"), L(13.0, 10), L(17.3, null, "mancante"), L(17.5, 10)];
  window.__soilsite.imposta(p);
});
const AV_DR = "Dr fuori da 0,35–0,85: estensione della correlazione (Skempton 1986, p. 446)";
const AV_SV = "σ′v0 fuori da 49–245 kPa: estensione della correlazione (Skempton 1986, p. 446)";
const intest = await page.$$eval("#letture thead tr:last-child th", (th) => th.map((x) => x.textContent));
const iN1 = intest.indexOf("(N1)60,E");
ok(iN1 >= 0 && intest[iN1 + 1] === "Dr (%)" && intest.indexOf("Avviso") > iN1 + 1, "Dr dopo (N1)60,E, prima di Avviso: " + intest);
ok(intestazioniN60NonAmmesse(intest).length === 0, "intestazioni N60 non ammesse: " + intestazioniN60NonAmmesse(intest));
const celle = () => page.$$eval("#letture tbody td.dr", (td) => td.map((x) => x.textContent));
// dalla v0.4.2 la colonna Avviso contiene anche gli avvisi di φ′, c_u ed E′ (in coda): qui si controlla solo la parte di Dr
const soloDr = (s) => s.split(" · ").filter((x) => !/^(φ′|c_u|E′)[: ]/.test(x)).join(" · ");
const avvisi = () => page.$$eval("#letture tbody td.avviso-n160e", (td) => td.map((x) => x.dataset.completo)).then((a) => a.map(soloDr));
const evid = () => page.$$eval("#letture tbody td.dr", (td) => td.map((x) => x.classList.contains("dr-avviso")));
let C = await celle(), A = await avvisi();
ok(JSON.stringify(C) === JSON.stringify(["65,5", "—", "59,7", "—", "50,2", "—", "39,5", "—", "—"]), "valori: " + JSON.stringify(C));
ok(A[0] === AV_SV && A[2] === "" && A[4] === "", "avvisi di σ′v0: " + JSON.stringify(A));
ok(A[6].startsWith("σ′v0 > 200 kPa") && A[6].endsWith(" · " + AV_SV), "avviso di C_N e di Dr insieme: " + A[6]);
ok(A[8].startsWith("C_N non calcolato: ") && A[1].startsWith("N60,E non calcolato: "), "motivi: " + JSON.stringify([A[1], A[8]]));
ok(JSON.stringify(await evid()) === JSON.stringify([true, false, false, false, false, false, true, false, false]), "evidenza: " + JSON.stringify(await evid()));
const t0 = await page.$eval("#letture tbody td.dr", (td) => td.title);
ok(t0 === "Dr = √[(N1)60,E / 60] (Skempton 1986, p. 446)", "suggerimento: " + t0);

// Dr fuori da 0,35–0,85 a σ′v0 = 100 kPa: valore e avviso
await page.evaluate(() => { const p = window.__soilsite.prova; p.letture[4].N = 4; window.__soilsite.imposta(p); });
C = await celle(); A = await avvisi();
ok(C[4] === "31,7" && A[4] === AV_DR, "Dr < 0,35: " + JSON.stringify([C[4], A[4]]));
await page.evaluate(() => { const p = window.__soilsite.prova; p.letture[4].N = 40; window.__soilsite.imposta(p); });
C = await celle(); A = await avvisi();
ok(C[4] === "100,4" && A[4] === "Dr > 100 %: oltre il limite fisico, estrapolazione oltre il campo di validità (Skempton 1986, p. 446)", "Dr > 1: " + JSON.stringify([C[4], A[4]]));

// dichiarazione unica con la frase su Dr, seguita dalla frase su φ′, c_u ed E′ (v0.4.2), poi l'ultima
const d = await page.textContent("#bozze-dichiarazione");
ok(d.includes("Dr deriva da (N1)60,E con la relazione di Skempton (1986), (N1)60/Dr² = 60, correlazione media per sabbie naturali normalmente consolidate; fuori da 0,35–0,85 di Dr e da 49–245 kPa di σ′v0 il valore è un'estensione. φ′, c_u, E′ e M derivano da N60,E") && d.endsWith("Non usare questi valori come N60 o (N1)60 in una relazione geotecnica."), "dichiarazione: " + d);

// senza E_R: «—» con il motivo, mai 0
await page.evaluate(() => { const p = window.__soilsite.prova; p.strumento.E_R_percento = null; window.__soilsite.imposta(p); });
C = await celle(); A = await avvisi();
ok(C.every((x) => x === "—") && A.every((x) => x === "N60,E non calcolato: E_R non dichiarato"), "senza E_R: " + JSON.stringify([C, A]));
await page.evaluate(() => { const p = window.__soilsite.prova; p.strumento.E_R_percento = 60; window.__soilsite.imposta(p); });

if (process.env.SCREENSHOT) await page.locator("#s-letture").screenshot({ path: process.env.SCREENSHOT });

// mai salvato, niente in stampa
const salvato = await page.evaluate(() => JSON.stringify(window.__soilsite.prova));
ok(!/I_D|Densità relativa|"Dr/.test(salvato), "Dr non salvato nella prova");
await page.uncheck("#stampa-parametri"); // v1.0.4: rapporto base (parametri inclusi per impostazione)
await page.evaluate(() => window.__soilsite.preparaStampa());
const st = await page.$eval("#stampa", (e) => { const c = e.cloneNode(true); c.querySelectorAll(".st-dichiarazioni, .st-differenze").forEach((x) => x.remove()); return c.textContent; });
await page.check("#stampa-parametri");
ok(!st.includes("Dr (") && !st.includes("Densità relativa") && !st.includes("Skempton"), "Dr escluso dalla stampa");

ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok dr nel browser:", n, "controlli");
