// Controllo nel browser della tabella delle letture: B01 spunta del rivestimento (specifica del 08/12/2026).
// Uso: node test/browser/letture.browser.mjs <cartella dell'app> [percorso di Chrome]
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
const url = `http://127.0.0.1:${server.address().port}/index.html`;
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage();
const errori = []; page.on("pageerror", (e) => errori.push(e.message));
page.on("response", (r) => r.status() >= 400 && !r.url().endsWith("/favicon.ico") && errori.push(`${r.status()} ${r.url()}`));
page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errori.push(m.text()));
await page.goto(url);
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

const spunta = "#strumento input[type=checkbox]";
const Nr = () => page.evaluate(() => window.__soilsite.prova.letture.map((r) => r.Nr));
const celleNr = () => page.$$eval("#letture tbody tr", (tr) => tr.map((r) => r.querySelectorAll("td input")[2]?.value ?? null));

// B01-a: prova con rivestimento e Nr misurati; togli e rimetti la spunta dall'interfaccia
await page.evaluate(() => {
  const p = window.__soilsite.prova;
  p.strumento.rivestimento_usato = true;
  p.letture = [{ z_m: 0.2, N: 4, Nr: 2, stato: "valida" }, { z_m: 0.4, N: 6, Nr: 5, stato: "valida" }, { z_m: 0.6, N: 7, Nr: 0, stato: "valida" }];
  window.__soilsite.imposta(p);
});
ok((await celleNr()).join("|") === "2|5|0", "celle Nr iniziali");
await page.uncheck(spunta);
ok((await Nr()).join("|") === "0|0|0", "spunta tolta: Nr = 0 nel modello");
await page.check(spunta);
ok((await Nr()).join("|") === "2|5|0", "spunta rimessa: Nr ripristinati");
ok((await celleNr()).join("|") === "2|5|0", "celle Nr ripristinate");
ok((await page.textContent("#errori")).includes("Nessun errore"), "nessun errore dopo il ripristino");

// B01-b: prima attivazione, nessun valore ricordato: celle vuote e messaggio nei Controlli
await page.evaluate(() => {
  const p = window.__soilsite.prova;
  p.strumento.rivestimento_usato = false;
  p.letture = [{ z_m: 0.2, N: 4, Nr: 0, stato: "valida" }, { z_m: 0.4, N: 6, Nr: 0, stato: "valida" }];
  window.__soilsite.imposta(p);
});
await page.check(spunta);
ok((await Nr()).every((x) => x === null), "prima attivazione: Nr null nel modello");
ok((await celleNr()).join("|") === "|", "prima attivazione: celle Nr vuote");
const err = await page.textContent("#errori");
ok(err.includes("letture[0]: Nr da inserire (prova con rivestimento)") && err.includes("letture[1]: Nr da inserire"), "messaggio «Nr da inserire»");
await page.fill("#letture tbody tr:nth-child(1) td:nth-child(3) input", "3");
await page.fill("#letture tbody tr:nth-child(2) td:nth-child(3) input", "1");
ok((await page.textContent("#errori")).includes("Nessun errore"), "Nr compilati: nessun errore");

// B02: valida → rifiuto → valida dal menu dello stato: N ripristinato; preforo → valida: N vuoto e segnalato
await page.evaluate(() => {
  const p = window.__soilsite.prova;
  p.strumento.rivestimento_usato = false;
  p.letture = [{ z_m: 0.2, N: null, Nr: null, stato: "preforo" }, { z_m: 0.4, N: 7, Nr: 0, stato: "valida" }];
  window.__soilsite.imposta(p);
});
const stato = (i) => `#letture tbody tr:nth-child(${i}) select`;
await page.selectOption(stato(2), "rifiuto");
ok((await page.evaluate(() => window.__soilsite.prova.letture[1].N)) === null, "rifiuto: N null");
await page.selectOption(stato(2), "valida");
ok((await page.evaluate(() => window.__soilsite.prova.letture[1].N)) === 7, "di nuovo valida: N = 7 ripristinato");
ok((await page.inputValue("#letture tbody tr:nth-child(2) td:nth-child(2) input")) === "7", "cella N ripristinata");
await page.selectOption(stato(1), "valida");
ok((await page.evaluate(() => window.__soilsite.prova.letture[0].N)) === null, "preforo → valida: N vuoto, non 0");
ok((await page.textContent("#errori")).includes("letture[0]: N da inserire"), "messaggio «N da inserire»");

// B07 (specifica del 08/12/2026): il preset AGI 1977 riporta la classe a «non indicata»
await page.evaluate(() => {
  const p = window.__soilsite.prova;
  Object.assign(p.strumento, { classe: null, preset: null, lunghezza_aste_m: 1, m_incudine_guida_kg: 18 });
  window.__soilsite.imposta(p);
});
const classe = "#strumento select";
await page.selectOption(classe, "DPSH-A");
ok((await page.evaluate(() => window.__soilsite.prova.strumento.classe)) === "DPSH-A", "classe scelta");
await page.click("#strumento button:has-text(\"Applica preset AGI 1977\")"); // dal 13/12/2026 nella sezione ci sono due pulsanti
const s7 = await page.evaluate(() => window.__soilsite.prova.strumento);
ok(s7.classe === null && (await page.inputValue(classe)) === "", "preset: classe «non indicata»");
ok(s7.preset === "AGI 1977" && s7.m_maglio_kg === 73 && s7.h_caduta_m === 0.75 && s7.angolo_punta_deg === 60 && s7.passo_m === 0.3 && s7.m_aste_per_m_kg_m === 4.6
  && Math.abs(s7.A_punta_m2 - Math.PI / 4 * 0.0508 ** 2) < 1e-12, "valori del preset");
ok(s7.lunghezza_aste_m === 1 && s7.m_incudine_guida_kg === 18, "campi non definiti dal preset invariati");
ok(await page.isVisible("#avviso-preset"), "avviso AGI visibile");
await page.selectOption(classe, "DPSH-A");
ok((await page.evaluate(() => window.__soilsite.prova.strumento.classe)) === "DPSH-A" && await page.isVisible("#avviso-preset"), "classe scelta a mano dopo il preset; avviso resta");

// B09 (specifica del 08/12/2026): «aggiungi lettura» crea una riga valida con N vuoto, cursore nella cella N
await page.evaluate(() => {
  const p = window.__soilsite.prova;
  Object.assign(p.strumento, { rivestimento_usato: false, passo_m: 0.2 });
  p.letture = [{ z_m: 0.2, N: 4, Nr: 0, stato: "valida" }];
  p.strati = [{ id: "A", z_da_m: 0, z_a_m: 1, natura: "", gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "" }];
  window.__soilsite.imposta(p);
});
await page.click("#agg-lettura");
const r9 = await page.evaluate(() => window.__soilsite.prova.letture[1]);
ok(r9.stato === "valida" && r9.N === null && r9.Nr === 0 && r9.z_m === 0.4, "riga nuova: valida, N vuoto");
ok((await page.inputValue("#letture tbody tr:nth-child(2) td:nth-child(2) input")) === "", "cella N vuota");
ok(await page.evaluate(() => document.activeElement === document.querySelector("#letture tbody tr:nth-child(2) td:nth-child(2) input")), "cursore nella cella N");
ok((await page.textContent("#errori")).includes("letture[1]: N da inserire"), "messaggio «N da inserire»");
ok((await page.textContent("#stat-tabella")).includes("quando i dati non hanno errori"), "statistiche sospese");
await page.keyboard.type("5");
ok((await page.textContent("#errori")).includes("Nessun errore"), "N compilato: nessun errore");
ok((await page.textContent("#stat-tabella tbody")).includes("4,5"), "lettura nelle statistiche (media 4,5)");

ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok letture nel browser:", n, "controlli");
