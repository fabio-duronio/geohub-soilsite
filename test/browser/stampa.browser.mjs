// Controllo nel browser della stampa A4 (richiede playwright-core, Chrome e pdftotext).
// Uso: node test/browser/stampa.browser.mjs <cartella dell'app> [percorso di Chrome]
// Variabile facoltativa: PDF (percorso del PDF A4 prodotto, per l'anteprima).
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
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
const origine = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
const errori = [], esterne = [];
page.on("pageerror", (e) => errori.push(e.message));
page.on("request", (r) => !r.url().startsWith(origine) && !r.url().startsWith("data:") && esterne.push(r.url()));
page.on("response", (r) => r.status() >= 400 && !r.url().endsWith("/favicon.ico") && errori.push(`${r.status()} ${r.url()}`));
page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errori.push(m.text()));
await page.goto(`${origine}/index.html`);
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
// pixel del fondo della campitura (#e4e7e5) nello screenshot di un campione della legenda
const fondoCampione = async (loc) => page.evaluate(async (s) => {
  const im = new Image(); im.src = "data:image/png;base64," + s; await im.decode();
  const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
  const g = c.getContext("2d"); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data; let k = 0;
  for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 0xe4) < 10 && Math.abs(d[i + 1] - 0xe7) < 10 && Math.abs(d[i + 2] - 0xe5) < 10) k++;
  return k;
}, (await loc.screenshot()).toString("base64"));
const VIETATE = ["bozza", "Ho verificato dati"]; // v1.0.4: R_pd nel rapporto; nessuna «bozza» né conferma

// esempio: strumento completo per R_pd (nel rapporto dalla v1.0.4), angolo della punta non fornito, testi ostili
await page.evaluate(() => {
  const p = window.__soilsite.prova;
  p.cantiere = 'Ortona <img src=x onerror="window.__xss=1"> & "prova"'; p.id = "DP1"; p.data_prova = "28/11/2026";
  Object.assign(p.strumento, { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2, m_aste_per_m_kg_m: 6, lunghezza_aste_m: 1, m_incudine_guida_kg: 18 });
  const L = (z, N, stato = "valida") => ({ z_m: z, N: stato === "valida" ? N : null, Nr: stato === "valida" ? 0 : null, stato });
  p.letture = [L(0.2, null, "preforo"), L(0.4, 3), L(0.6, 4), L(0.8, 5), L(1.0, null, "rifiuto"), L(1.4, 9), L(1.6, null, "mancante"), L(1.8, 11)];
  for (let i = 1; i <= 40; i++) p.letture.push(L(Math.round((1.8 + 0.2 * i) * 1000) / 1000, 10 + (i % 9)));
  p.strati = [
    { id: "1", z_da_m: 0, z_a_m: 1.0, natura: "<b>limo</b> argilloso", gamma_kN_m3: 18.5, gamma_sat_kN_m3: 19.5, note: "" },
    { id: "2", z_da_m: 1.0, z_a_m: 10.0, natura: "sabbia limosa", gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "" }];
  p.falda.quota_m = 2.5;
  window.__soilsite.imposta(p);
  window.__stampe = 0; window.print = () => { window.__stampe++; };
});
ok(await page.isHidden("#stampa"), "documento di stampa nascosto a schermo");
ok(await page.isVisible("#s-rpd"), "R_pd presente a schermo");
ok(await page.isChecked("#stampa-parametri") && (await page.$("#stampa-conferma")) === null, "parametri inclusi per impostazione, nessuna conferma");

// pulsante Stampa: prepara il documento e chiama la stampa del browser
await page.fill("#stampa-allegato", "4");
await page.click("#stampa-avvia");
ok(await page.evaluate(() => window.__stampe) === 1, "stampa del browser richiamata");
const titoli = await page.$$eval("#stampa h2", (h) => h.map((x) => x.textContent));
ok(JSON.stringify(titoli) === JSON.stringify(["1. Identificazione", "2. Strumento", "3. Strati e falda", "4. Profilo N/profondità",
  "5. Statistiche per strato (N grezzo)", "6. Letture", "7. Avvisi, note e dicitura", "8. Parametri stimati da correlazione",
  "9. Differenze attese rispetto ad altri programmi"]), "sezioni nell'ordine approvato: " + titoli);
const doc = await page.textContent("#stampa");
for (const v of VIETATE) ok(!doc.includes(v), `«${v}» assente dal documento`);
ok(doc.includes("R_pd per strato (MPa)") && doc.includes("β (Pasqualini 1983; SPT di riferimento AGI 1977)1,512") && doc.includes("Avvertenza: valori stimati da correlazioni empiriche"), "R_pd per strato, β e avvertenza nel documento");
ok(doc.includes("Nessuna correzione di N in falda"), "differenze attese nel documento");
ok(doc.includes("Allegato n.4"), "numero di allegato");
ok(doc.includes("non fornito"), "campi vuoti «non fornito»");
ok(doc.includes("C6.2.2.3 e C6.2.2.4") && doc.includes("(NTC 2018, §6.2.2)"), "dicitura normativa");
ok(doc.includes("Dopo un rifiuto, il conteggio successivo riparte dalla profondità registrata del rifiuto."), "dichiarazione sul rifiuto nel documento");
// tratto dopo il rifiuto e dopo il mancante nella tabella delle letture
const righeL = await page.$$eval("#stampa .letture tbody tr", (tr) => tr.map((r) => [...r.children].map((td) => td.textContent)));
ok(JSON.stringify(righeL[5]) === JSON.stringify(["1,4", "9", "valida", "2 – sabbia limosa", "1,0–1,4", "—", "—", "—", "—", "—"]) && righeL[7][4] === "1,6–1,8", "tratti in stampa: " + righeL[5] + " / " + righeL[7]);
ok(righeL[1][8] === "4,5" && righeL[1][9] === "2,54" && righeL[7][9] === "8,73", "N_SPT,eq e R_pd in stampa (valori controllati a mano in test/stampa.test.mjs): " + righeL[1] + " / " + righeL[7]);
// testi ostili: solo testo
ok(await page.$$eval("#stampa img", (i) => i.filter((x) => !x.classList.contains("profilo") && !x.classList.contains("profilo-param") && !x.classList.contains("campione")).length) === 0, "nessuna immagine dai testi inseriti (esclusi profili e campioni dei retini)");
ok(await page.$$eval("#stampa b", (b) => b.length) === 0, "nessun elemento HTML dai testi inseriti");
ok(doc.includes('<img src=x onerror="window.__xss=1">') && doc.includes("<b>limo</b> argilloso"), "testi mostrati come scritti");
ok(await page.evaluate(() => window.__xss) === undefined, "nessuno script eseguito");
// profilo come immagine, con legenda
const img = await page.$eval("#stampa img.profilo", (i) => ({ src: i.src.slice(0, 22), w: i.naturalWidth, h: i.naturalHeight }));
ok(img.src === "data:image/png;base64," && img.w > 600 && img.h > img.w, "profilo come immagine PNG: " + JSON.stringify(img));
ok((await page.$$("#stampa .legenda:not(.legenda-retini) li")).length === 9, "legenda completa sotto il profilo");
const duplicati = await page.evaluate(() => { const c = {}; document.querySelectorAll("[id]").forEach((e) => { c[e.id] = (c[e.id] ?? 0) + 1; }); return Object.entries(c).filter(([, k]) => k > 1).map(([id, k]) => `${id} ×${k}`); });
ok(duplicati.length === 0, "nessun id duplicato nella pagina: " + duplicati.join(", "));
ok(await page.evaluate(() => Object.keys(Chart.instances).length) === 2, "grafico temporaneo distrutto dopo l'immagine (restano profilo e profilo a scelta)");
// tabella delle letture: dalla v1.0.4 con N_SPT,eq e R_pd (le altre derivate restano fuori)
const intest = await page.$$eval("#stampa .letture thead th", (th) => th.map((x) => x.textContent));
ok(JSON.stringify(intest) === JSON.stringify(["z (m)", "N (colpi)", "Stato", "Strato", "Tratto (m)", "σv0 (kPa)", "u0 (kPa)", "σ′v0 (kPa)", "N_SPT,eq", "R_pd (MPa)"]), "colonne delle letture: " + intest);
ok((await page.$$("#stampa .letture tbody tr")).length === 48, "tutte le letture in tabella");

// in stampa: solo il documento
await page.emulateMedia({ media: "print" });
ok(await page.isHidden("main") && await page.isHidden("body > header") && await page.isVisible("#stampa"), "a stampa solo il documento");
const fondoStampa = await fondoCampione(page.locator("#stampa .legenda:not(.legenda-retini) li").filter({ hasText: /^preforo$/ }).locator("svg"));
ok(fondoStampa > 20, "campione «preforo» campito nella legenda in stampa: " + fondoStampa + " pixel");
const pdfPath = process.env.PDF ?? join(mkdtempSync(join(tmpdir(), "soilsite-")), "stampa.pdf");
await page.pdf({ path: pdfPath, preferCSSPageSize: true, printBackground: true });
const pagine = execFileSync("pdftotext", ["-layout", pdfPath, "-"]).toString().split("\f").filter((t) => t.trim());
ok(pagine.length >= 2, "documento di più pagine: " + pagine.length);
pagine.forEach((t, i) => {
  ok(t.includes("GeoHub-SoilSite – Prova penetrometrica dinamica"), `intestazione a pagina ${i + 1}`);
  ok(t.includes(`pag. ${i + 1} di ${pagine.length}`), `«pag. ${i + 1} di ${pagine.length}»`);
});
// il profilo è un'immagine nel PDF (il documento si ricostruisce anche al momento della stampa)
const immagini = execFileSync("pdfimages", ["-list", pdfPath]).toString().trim().split("\n").slice(2);
ok(immagini.some((r) => { const c = r.trim().split(/\s+/); return c[2] === "image" && Number(c[3]) > 600; }), "profilo presente nel PDF: " + immagini.join(" | "));
const tutto = pagine.join("\n");
for (const v of VIETATE) ok(!tutto.includes(v), `«${v}» assente dal PDF`);
ok(tutto.replace(/\s+/g, " ").includes("Dopo un rifiuto, il conteggio successivo riparte dalla profondità registrata del rifiuto."), "dichiarazione sul rifiuto nel PDF");
ok(tutto.indexOf("4. Profilo N/profondità") < tutto.indexOf("5. Statistiche") && tutto.indexOf("5. Statistiche") < tutto.indexOf("6. Letture"), "ordine nel PDF");
await page.emulateMedia({ media: "screen" });

// stampa bloccata con errori nei dati
await page.fill("#letture tbody tr:nth-child(3) td:nth-child(1) input", "0,1");
await page.click("#stampa-avvia");
ok(await page.evaluate(() => window.__stampe) === 1, "nessuna stampa con errori");
ok(await page.isVisible("#stampa-messaggio") && (await page.textContent("#stampa-messaggio")).startsWith("Stampa non disponibile: i dati hanno errori"), "messaggio di blocco");
await page.fill("#letture tbody tr:nth-child(3) td:nth-child(1) input", "0,6");
ok(await page.isHidden("#stampa-messaggio"), "messaggio tolto dopo la correzione");
// la stampa non cambia la prova
ok(!/"R_pd"|"sezioni"|"allegato"/.test(await page.evaluate(() => JSON.stringify(window.__soilsite.prova))), "nulla salvato nella prova");

ok(esterne.length === 0, "nessuna richiesta esterna: " + esterne.join(" | "));
ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok stampa nel browser:", n, "controlli");
