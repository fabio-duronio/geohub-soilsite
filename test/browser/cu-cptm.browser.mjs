// Controllo nel browser di c_u da CPTM e delle tensioni per la CPTM (v0.5.2, specifica claude/soilsite-v052-cu-cptm-specifica.md).
// Uso: node test/browser/cu-cptm.browser.mjs <cartella dell'app> [percorso di Chrome]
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
const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
const errori = []; page.on("pageerror", (e) => errori.push(e.message));
page.on("response", (r) => r.status() >= 400 && !r.url().endsWith("/favicon.ico") && errori.push(`${r.status()} ${r.url()}`));
page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errori.push(m.text()));
await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

await page.selectOption("#tipo-prova", "CPTM");
// stesso caso interno del test di modello (σv0: 0,5 m → 9; 1,0 m → 18; 2,0 m → 37 kPa; N_k = 15)
await page.evaluate(() => {
  const p = window.__soilsite.prova; p.cantiere = "Esempio"; p.id = "CPTM-cu";
  Object.assign(p.strumento, { tipo_punta: "con_manicotto", unita: "kPa" });
  p.strati = [{ id: "1", z_da_m: 0, z_a_m: 3, natura: "argilla limosa", gamma_kN_m3: 18, gamma_sat_kN_m3: 19, note: "" },
    { id: "2", z_da_m: 3, z_a_m: 6, natura: "sabbia", gamma_kN_m3: 19, gamma_sat_kN_m3: 20, note: "" },
    { id: "3", z_da_m: 6, z_a_m: 8, natura: "argilla limosa grigia", gamma_kN_m3: 18, gamma_sat_kN_m3: 19, note: "" }];
  p.falda = { quota_m: 1, non_rilevata: false, note: "" };
  const L = (z, qc) => ({ z_m: z, qc, fs: null, stato: "valida", assegnazione: null });
  p.letture = [L(0.5, 600), L(1.0, 800), L(2.0, 1000), L(4.0, 3000), L(7.0, 1500)];
  window.__soilsite.imposta(p);
});
const intest = await page.$$eval("#cptm-letture thead tr:last-child th", (th) => th.map((x) => x.textContent));
ok(["σv0 (kPa)", "σ′v0 (kPa)", "c_u (kPa)", "Avviso c_u"].every((h) => intest.includes(h)), "colonne tensioni e c_u: " + intest);
const col = (cls) => page.$$eval(`#cptm-letture tbody td.${cls}`, (td) => td.map((x) => x.textContent));
ok(JSON.stringify(await col("sv0")) === JSON.stringify(["9,0", "18,0", "37,0", "76,0", "135,0"]), "σv0: " + await col("sv0"));
ok((await col("cu")).every((x) => x === "—"), "senza N_k nessun c_u");
// strati coesivi senza N_k segnalati in testa, con collegamento al campo
const seg = await page.$$eval("#cptm-cu-segnalazioni li", (li) => li.map((x) => x.textContent));
ok(seg.length === 2 && seg[0].includes("Strato 1") && seg[1].includes("Strato 3"), "segnalazioni: " + seg);
await page.click("#cptm-cu-segnalazioni li:first-child button");
ok(await page.evaluate(() => document.activeElement?.matches('input.nk[data-strato="1"]')), "il collegamento porta al campo N_k dello strato 1");

// N_k senza origine: «—» con motivo; poi origine e motivazione
await page.fill('#strati input.nk[data-strato="1"]', "15");
ok((await page.$$eval("#cptm-letture tbody td.cu", (td) => td[2].title)).includes("origine e motivazione"), "motivo: origine e motivazione");
await page.selectOption('#strati select.nk-origine[data-strato="1"]', "da_letteratura");
await page.fill('#strati input.nk-motivazione[data-strato="1"]', "caso interno");
ok(JSON.stringify((await col("cu")).slice(0, 3)) === JSON.stringify(["39,4", "52,1", "64,2"]), "c_u: " + await col("cu"));
ok((await page.$$eval("#cptm-cu-segnalazioni li", (li) => li.length)) === 1, "resta segnalato solo lo strato 3");
const P = await page.evaluate(() => window.__soilsite.prova.strati[0]);
ok(P.N_k === 15 && P.N_k_origine === "da_letteratura" && P.N_k_motivazione === "caso interno" && !("N_k_max" in P), "campi salvati nello strato: " + JSON.stringify(P));

// N_k,max: intervallo tra parentesi; copia sugli strati con lo stesso retino
await page.fill('#strati input.nk-max[data-strato="1"]', "18");
ok((await col("cu"))[2] === "64,2 (53,5)", "intervallo con N_k,max: " + (await col("cu"))[2]);
await page.click('#strati tbody tr:first-child button.copia-nk');
const S3 = await page.evaluate(() => window.__soilsite.prova.strati[2]);
ok(S3.N_k === 15 && S3.N_k_max === 18 && S3.N_k_origine === "da_letteratura", "copia sullo strato 3 (stesso retino): " + JSON.stringify(S3));
ok(await page.evaluate(() => !("N_k" in window.__soilsite.prova.strati[1])), "strato sabbioso non toccato");
ok((await page.$$eval("#cptm-cu-segnalazioni li", (li) => li.length)) === 0, "nessuna segnalazione dopo la copia");

// avviso: N_k fuori 7–18
await page.fill('#strati input.nk[data-strato="1"]', "20"); await page.fill('#strati input.nk-max[data-strato="1"]', "");
const av = await page.$$eval("#cptm-letture tbody td.avviso-cu", (td) => td.map((x) => x.textContent));
ok(av[2].includes("N_k fuori 7–18"), "avviso N_k fuori campo: " + av[2]);
await page.fill('#strati input.nk[data-strato="1"]', "15");

// statistiche, riepilogo, nota, dichiarazione
const riep = await page.$$eval("#cptm-cu-riepilogo li", (li) => li.map((x) => x.textContent));
ok(riep.some((x) => x.includes("Strato 1 – argilla limosa – N_k 15 (da letteratura) – c_u media 51,9 kPa") && x.includes("(n = 3)")), "riepilogo: " + riep);
ok((await page.$$eval("#cptm-cu-statistiche tbody tr", (tr) => tr.length)) === 3, "statistiche c_u: una riga per strato");
ok((await page.textContent("#cptm-cu-nota")).includes("lineare"), "nota sui due percorsi");
const dich = await page.textContent("#cptm-cu-dichiarazione");
ok(dich.includes("eq. 4-61") && dich.includes("sovrastimata") && dich.includes("App. B, p. B-4"), "dichiarazione c_u visibile");
ok((await page.textContent("#cptm-tensioni-dichiarazione")).includes("AGI 1977"), "dichiarazione delle tensioni");

// profilo: quattro pannelli; stampa: tensioni sì, c_u no, tre immagini di profilo
ok((await page.$$eval("#cptm-profilo canvas", (c) => c.length)) === 4, "quattro pannelli del profilo");
await page.uncheck("#stampa-parametri"); // v1.0.4: rapporto base (parametri inclusi per impostazione)
ok(await page.evaluate(() => window.__soilsite.preparaStampa()) === null, "stampa non bloccata");
const st = await page.$eval("#stampa", (e) => { const c = e.cloneNode(true); c.querySelectorAll(".st-differenze").forEach((x) => x.remove()); return c.textContent; });
ok(st.includes("σv0 (kPa)") && st.includes("σ′v0 (kPa)") && !/c_u|N_k/.test(st), "stampa: tensioni senza c_u");
ok((await page.$$eval("#stampa img.profilo-cptm", (im) => im.length)) === 3, "stampa: tre immagini di profilo");
await page.check("#stampa-parametri");

ok(errori.length === 0, "errori in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log(`ok browser cu-cptm (${n} controlli)`);
