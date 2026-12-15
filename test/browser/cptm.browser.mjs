// Controllo nel browser della CPTM (specifica approvata il 12/12/2026, claude/soilsite-v050-cpt-specifica.md).
// Uso: node test/browser/cptm.browser.mjs <cartella dell'app> [percorso di Chrome]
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

// Selettore del tipo di prova nell'identificazione: DP (predefinito) | CPTM
ok(await page.$("#tipo-prova") !== null, "selettore #tipo-prova");
ok(await page.$eval("#tipo-prova", (s) => s.value) === "DP", "predefinito DP");
ok(await page.isVisible("#s-strumento"), "sezione strumento DP visibile con DP");
const dpVisibili = await page.$$eval("#letture thead tr:last-child th", (th) => th.length);
ok(dpVisibili > 0, "tabella letture DP presente");

await page.selectOption("#tipo-prova", "CPTM");
ok(await page.evaluate(() => window.__soilsite.prova.tipo_prova) === "CPTM", "la prova diventa CPTM");
ok(!(await page.isVisible("#s-rpd")), "sezione R_pd (DP) nascosta con CPTM");
ok(await page.isVisible("#cptm-strumento") && await page.isVisible("#cptm-letture"), "sezioni CPTM visibili");

// dati: stessi valori del test di modello (unità kPa)
await page.evaluate(() => {
  const p = window.__soilsite.prova; p.cantiere = "Esempio"; p.id = "CPTM1";
  Object.assign(p.strumento, { tipo_punta: "con_manicotto", passo_nominale_m: 0.2, unita: "kPa" });
  p.strati = [{ id: "1", z_da_m: 0, z_a_m: 2, natura: "limo", gamma_kN_m3: 18, gamma_sat_kN_m3: 19, note: "" },
    { id: "2", z_da_m: 2, z_a_m: 5, natura: "sabbia", gamma_kN_m3: 19, gamma_sat_kN_m3: 20, note: "" }];
  const L = (z, qc, fs, stato = "valida") => ({ z_m: z, qc, fs, stato, assegnazione: null });
  p.letture = [L(0.5, 1000, 20), L(1.0, 3000, 90), L(1.5, 2000, 40), L(2.5, 0, 5), L(3.0, 2000, null)];
  window.__soilsite.imposta(p);
});
const intest = await page.$$eval("#cptm-letture thead tr:last-child th", (th) => th.map((x) => x.textContent));
ok(["z (m)", "q_c", "f_s", "Stato"].every((h) => intest.some((x) => x.startsWith(h))), "colonne di input: " + intest);
ok(intest.some((x) => x.includes("R_f") && x.includes("rapporto di attrito meccanico")), "colonna R_f etichettata: " + intest);
// dalla v0.5.2 (14/12/2026) compaiono σv0, σ′v0 e c_u (bozza), controllati in test/browser/cu-cptm.browser.mjs
ok(!intest.some((x) => /N60|Nr|R_pd|E′|\bN\b/.test(x)), "nessuna colonna DP (Dr, φ′ e M della CPTM dalla v1.0): " + intest);
const col = (cls) => page.$$eval(`#cptm-letture tbody td.${cls}`, (td) => td.map((x) => x.textContent));
ok(JSON.stringify(await col("rf")) === JSON.stringify(["2,0", "3,0", "2,0", "—", "—"]), "R_f: " + await col("rf"));
const tit = await page.$$eval("#cptm-letture tbody td.rf", (td) => td.map((x) => x.title));
ok(tit[3].includes("q_c nulla"), "motivo R_f con q_c nulla: " + tit[3]);
ok(tit[4].includes("f_s non inserita"), "motivo R_f con f_s assente: " + tit[4]);

// dichiarazione obbligatoria sempre visibile
const dich = await page.$eval("#cptm-dichiarazione", (e) => e.textContent);
ok(dich.includes("non è confrontabile") && dich.includes("ASTM D3441") && dich.includes("dietro la punta"), "dichiarazione visibile");

// avviso D1 solo con «no»
const avvisi = () => page.$$eval("#cptm-avvisi li", (li) => li.map((x) => x.textContent));
ok(!(await avvisi()).some((x) => x.includes("aste interne")), "nessun avviso con «non noto»");
await page.selectOption("#cptm-aste", "no");
ok((await avvisi()).some((x) => x.includes("aste interne")), "avviso con «no»");
ok(await page.evaluate(() => window.__soilsite.prova.letture[0].qc) === 1000, "il campo non cambia i valori");
await page.selectOption("#cptm-aste", "si");
ok(!(await avvisi()).some((x) => x.includes("aste interne")), "nessun avviso con «sì»");

// statistiche per strato e profilo
ok((await page.$$eval("#cptm-statistiche tbody tr", (tr) => tr.length)) >= 2, "statistiche: una riga per strato");
ok(await page.isVisible("#cptm-profilo canvas"), "profilo q_c/f_s/R_f disegnato");

// stampa A4: dichiarazione, tre immagini di profilo (q_c, f_s, R_f), dicitura; stampa bloccata con errori
ok(await page.evaluate(() => window.__soilsite.preparaStampa()) === null, "stampa non bloccata");
const st = await page.$eval("#stampa", (e) => e.textContent);
ok(st.includes("non è confrontabile") && st.includes("rapporto di attrito meccanico") && st.includes("NTC 2018"), "testi della stampa CPTM");
const imm = await page.$$eval("#stampa img.profilo-cptm", (im) => im.map((x) => [x.naturalWidth, x.naturalHeight]));
ok(imm.length === 3 && imm.every(([w, h]) => w > 100 && h > 500), "tre immagini di profilo: " + JSON.stringify(imm));
ok(process.env.PDF ? (await page.emulateMedia({ media: "print" }), await page.pdf({ path: process.env.PDF, format: "A4" }), true) : true, "pdf facoltativo");
await page.emulateMedia({ media: "screen" });

// importazione: colonne z, q_c, f_s
await page.evaluate(() => { document.querySelector("#cptm-apri-import").click(); });
await page.fill("#import-testo", "z\tqc\tfs\n0,2\t1000\t20\n0,4\t2000\t\n0,6\tP\t\n");
ok((await page.textContent("#import-anteprima")).includes("1000"), "anteprima importazione CPTM");
await page.click("#import-esegui"); // con letture presenti: prima conferma, poi sostituzione
ok((await page.textContent("#import-conferma")).includes("sostituite"), "conferma della sostituzione");
await page.click("#import-esegui");
const L = await page.evaluate(() => window.__soilsite.prova.letture);
ok(L.length === 3 && L[0].qc === 1000 && L[0].fs === 20 && L[1].fs === null && L[2].stato === "preforo" && L[2].qc === null, "letture importate: " + JSON.stringify(L));

// ritorno a DP: tornano le sezioni DP; il file DP non porta campi CPTM
await page.selectOption("#tipo-prova", "DP");
ok(await page.evaluate(() => window.__soilsite.prova.versione_schema === 1 && !("tipo_prova" in window.__soilsite.prova)), "ritorno a DP: prova DP vuota, schema 1");
ok(await page.isVisible("#s-rpd") || await page.isVisible("#s-strumento"), "sezioni DP di nuovo visibili");

ok(errori.length === 0, "errori in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log(`ok browser cptm (${n} controlli)`);
