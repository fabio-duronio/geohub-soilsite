// Controllo nel browser delle funzioni della v1.0 (scheda SoilSite 1.0 approvata il 15/12/2026): Dr, φ′, M da CPTM, M da DP con PI,
// genesi e colori CARG, sintesi per strato, profilo a scelta, impostazioni, rapporto con casella e conferma.
// Uso: node test/browser/v10.browser.mjs <cartella dell'app> [percorso di Chrome]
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

// 1. CPTM: caso della scheda (F) con σ′v0 da falda non rilevata
await page.selectOption("#tipo-prova", "CPTM");
await page.evaluate(() => {
  const p = window.__soilsite.prova; p.cantiere = "Esempio"; p.id = "CPTM-v10";
  Object.assign(p.strumento, { tipo_punta: "con_manicotto", unita: "MPa" });
  p.strati = [{ id: "1", z_da_m: 0, z_a_m: 4, natura: "sabbia", gamma_kN_m3: 18, gamma_sat_kN_m3: 20, note: "" },
    { id: "2", z_da_m: 4, z_a_m: 8, natura: "argilla limosa", gamma_kN_m3: 18, gamma_sat_kN_m3: 19, note: "" }];
  p.falda = { quota_m: null, non_rilevata: true, note: "" };
  p.letture = [{ z_m: 1, qc: 5, fs: null, stato: "valida" }, { z_m: 2, qc: 6, fs: null, stato: "valida" }, { z_m: 5, qc: 1.2, fs: null, stato: "valida" }];
  window.__soilsite.imposta(p);
});
const gr = await page.$$eval("#cptm-letture thead tr.gruppi th", (th) => th.map((x) => x.textContent));
ok(["Tensioni", "Resistenza", "Deformabilità", "Avvisi"].every((g) => gr.includes(g)), "intestazioni di gruppo CPTM: " + gr);
const col = (cls) => page.$$eval(`#cptm-letture tbody td.${cls}`, (td) => td.map((x) => x.textContent));
ok((await col("dr"))[0] === "—" && (await col("phi"))[0] !== "—", "senza Q_C e OCR: Dr «—», φ′ calcolato");
await page.selectOption('select.compressibilita[data-strato="1"]', "media");
await page.click('#strati tbody tr:first-child button.ocr-nc');
ok(await page.evaluate(() => window.__soilsite.prova.strati[0].OCR) === 1, "pulsante NC: OCR = 1");
const dr = await col("dr"), m = await col("m");
ok(dr[0] !== "—" && m[0] !== "—", "Dr e M calcolati: " + dr + " / " + m);
ok((await page.getAttribute("#cptm-letture tbody tr:first-child td.dr", "title")).includes("q_c,E"), "suggerimento con q_c,E");
await page.fill('#strati input.alfa[data-strato="2"]', "2");
await page.selectOption('select.alfa-origine[data-strato="2"]', "da_letteratura");
await page.fill('#strati input.alfa-motivazione[data-strato="2"]', "caso interno");
ok((await col("m"))[2] === "2,4", "M coesivi = α·q_c meccanica: " + (await col("m"))[2]);
await page.click('#strati tbody tr:first-child button.copia-successivo');
ok(await page.evaluate(() => window.__soilsite.prova.strati[1].compressibilita) === "media", "copia nel successivo");
ok((await page.textContent("#cptm-sabbie-dichiarazione")).includes("Fig. B-5"), "dichiarazione CPTM sabbie");

// 2. Genesi e colore
await page.selectOption('select.genesi[data-strato="1"]', "marino");
ok(await page.evaluate(() => window.__soilsite.prova.strati[0].genesi) === "marino", "genesi salvata nello strato");
const leg = await page.$$eval("#cptm-colonna-legenda li", (li) => li.map((x) => x.textContent));
ok(leg.some((t) => t.includes("sabbia, marino")), "legenda con la genesi: " + leg);
await page.selectOption('select.genesi[data-strato="1"]', "");
ok(await page.evaluate(() => !("genesi" in window.__soilsite.prova.strati[0])), "«non indicata» toglie il campo");

// 3. Sintesi, impostazioni, profilo a scelta
// v1.0.1: sintesi a 8 colonne raggruppata per strato, note apribili sotto il parametro
const tit = await page.$$eval("#sintesi tr.strato-tit th", (th) => th.map((x) => x.textContent));
ok(tit.length === 2 && tit[0] === "Strato 1 · 0,0–4,0 m · sabbia", "sintesi: titoli degli strati: " + tit);
const sint = await page.$$eval("#sintesi table.sintesi tbody tr:not(.strato-tit):not(.nota)", (tr) => tr.map((x) => [...x.children].map((c) => c.textContent)));
ok(sint.length === 8 && sint[0][0] === "Dr (%)" && sint[0][1] === "2/2", "sintesi: righe e valori validi: " + JSON.stringify(sint[0]));
const iCu = sint.findIndex((r, i) => i >= 4 && r[0] === "c_u (kPa)");
ok(sint[iCu][1] === "0/1" && /— 1/.test(sint[iCu][8]), "sintesi: segnale dei motivi: " + JSON.stringify(sint[iCu]));
ok((await page.$$("#sintesi tr.nota:not([hidden])")).length === 0, "note chiuse di default");
const btn = (await page.$$("#sintesi table.sintesi tbody tr:not(.strato-tit):not(.nota) button.note"));
await page.$$eval("#sintesi tr:not(.strato-tit):not(.nota)", (tr) => { const r = tr.filter((x) => x.children[0]?.textContent === "c_u (kPa)")[1]; r.querySelector("button.note").click(); });
ok(/N_k/.test(await page.$$eval("#sintesi tr.nota:not([hidden])", (tr) => tr.map((x) => x.textContent).join(" "))), "nota aperta con il motivo di c_u");
ok(btn.length > 0 && (await page.textContent("#quadro-box")).includes("Fig. B-5"), "quadro delle correlazioni nel riquadro in alto");
ok((await page.textContent("#impostazioni")).includes("101,3 kPa") && (await page.textContent("#impostazioni")).includes("Fig. B-5"), "riquadro impostazioni e metodi");
ok(await page.isVisible("#profilo-scelta"), "profilo a scelta visibile");
await page.selectOption("#profilo-scelta-sel", "phi");
const xt = await page.evaluate(() => Object.values(Chart.instances).find((c) => c.canvas.id === "profilo-scelta-tela").options.scales.x.title.text);
ok(xt === "φ′ (°, bozza)", "profilo della grandezza scelta: " + xt);
const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#profilo-png")]);
ok(dl.suggestedFilename() === "CPTM-v10_phi_bozza.png", "Scarica PNG: " + dl.suggestedFilename());

// 4. Rapporto: casella spenta di default, conferma obbligatoria
ok(!(await page.isChecked("#stampa-parametri")) && await page.isHidden("#stampa-conferma-etichetta"), "casella spenta, conferma nascosta");
await page.evaluate(() => window.__soilsite.preparaStampa());
ok(!(await page.textContent("#stampa")).includes("Parametri stimati"), "rapporto senza parametri di default");
await page.check("#stampa-parametri");
ok(await page.isVisible("#stampa-conferma-etichetta"), "conferma visibile");
ok(await page.evaluate(() => window.__soilsite.preparaStampa()), "senza conferma: stampa bloccata");
ok((await page.textContent("#stampa-messaggio")).includes("Ho verificato dati, applicabilità e risultati"), "messaggio di conferma");
await page.check("#stampa-conferma");
ok(!(await page.evaluate(() => window.__soilsite.preparaStampa())), "con conferma: stampa disponibile");
const st = await page.textContent("#stampa");
ok(st.includes("9. Parametri stimati da correlazione (bozza)") && st.includes("Quadro delle correlazioni") && st.includes("Motivi dei «—»") && st.includes("Strato 1 · 0,0–4,0 m · sabbia"), "sezione dei parametri in stampa, raggruppata per strato");
ok((await page.$$("#stampa img.profilo-param")).length === 4, "quattro profili dei parametri in stampa");
const nG = await page.evaluate(() => Object.keys(Chart.instances).length); ok(nG === 6, "grafici temporanei distrutti (restano profilo DP, 4 pannelli CPTM e profilo a scelta): " + nG);

// 5. DP: PI con f usato nel calcolo
await page.selectOption("#tipo-prova", "DP");
await page.evaluate(() => {
  const p = window.__soilsite.prova;
  Object.assign(p.strumento, { classe: "DPSH-B", m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2, m_aste_per_m_kg_m: 6, lunghezza_aste_m: 1, m_incudine_guida_kg: 18, E_R_percento: 60, E_R_origine: "dichiarato", E_R_motivazione: "caso interno" });
  p.strati = [{ id: "1", z_da_m: 0, z_a_m: 0.4, natura: "argilla", gamma_kN_m3: 19, gamma_sat_kN_m3: 20, note: "", caso_E: null }];
  p.falda = { quota_m: null, non_rilevata: true, note: "" };
  p.letture = [0.2, 0.4].map((z) => ({ z_m: z, N: 10, Nr: 0, stato: "valida" }));
  window.__soilsite.imposta(p);
});
await page.fill('#strati input.pi[data-strato="1"]', "30");
ok((await page.textContent("#strati .pi-f")) === "f = 4,68", "f usato accanto a PI: " + await page.textContent("#strati .pi-f"));
const mDp = await page.$$eval("#letture tbody td.m", (td) => td.map((x) => [x.textContent, x.title]));
ok(mDp[0][0] !== "—" && mDp[0][1].includes("f = 4,68"), "M DP con f nel suggerimento: " + JSON.stringify(mDp[0]));
await page.fill('#strati input.pi[data-strato="1"]', "70");
ok((await page.textContent("#strati .pi-f")) === "fuori da 15–65" && (await page.$$eval("#letture tbody td.m", (td) => td[0].textContent)) === "—", "PI fuori campo: «—»");
const grDp = await page.$$eval("#letture thead tr.gruppi th", (th) => th.map((x) => x.textContent));
ok(grDp.includes("Deformabilità") && grDp.includes("Resistenza"), "intestazioni di gruppo DP: " + grDp);
ok(errori.length === 0, "nessun errore nella pagina: " + errori.join(" | "));
await browser.close(); server.close();
console.log(`ok browser v1.0 (${n} controlli)`);
