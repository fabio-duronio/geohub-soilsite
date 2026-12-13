// Controllo nel browser della colonna stratigrafica (richiede playwright-core, Chrome, pdfimages).
// Uso: node test/browser/colonna.browser.mjs <cartella dell'app> [percorso di Chrome]
// Variabili facoltative: SCREENSHOT (sezione del profilo con la colonna), PDF (stampa A4).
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

// strato 1 riconosciuto (LA), strato 2 non riconosciuto, strato 3 riconosciuto (GS); falda a 2,5 m
await page.evaluate(() => {
  const p = window.__soilsite.prova;
  p.cantiere = "Esempio interno"; p.id = "DP1"; p.strumento.passo_m = 0.2;
  const L = (z, N, stato = "valida") => ({ z_m: z, N: stato === "valida" ? N : null, Nr: stato === "valida" ? 0 : null, stato });
  p.letture = [L(0.2, null, "preforo")];
  [3, 4, 5, 6, 5, 7, 8, 6, 7, 9, 12, 14, 18, 22, 20, 25, 28, 30, 27].forEach((N, i) => p.letture.push(L(Math.round((0.4 + 0.2 * i) * 1000) / 1000, N)));
  p.strati = [
    { id: "1", z_da_m: 0, z_a_m: 1.2, natura: "limo argilloso", gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "" },
    { id: "2", z_da_m: 1.2, z_a_m: 2.4, natura: "terreno di riporto", gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "" },
    { id: "3", z_da_m: 2.4, z_a_m: 4.2, natura: "ghiaia sabbiosa", gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "" }];
  p.falda.quota_m = 2.5;
  window.__soilsite.imposta(p);
});
// legenda dei retini e avviso per la natura non riconosciuta
const leg = await page.$$eval("#colonna-legenda li", (li) => li.map((x) => x.textContent));
ok(JSON.stringify(leg) === JSON.stringify(["LA/AL – limo e argilla", "GS/SG – ghiaia e sabbia", "non riconosciuto"]), "legenda dei retini: " + leg);
ok((await page.$$("#colonna-legenda li canvas, #colonna-legenda li img")).length === 3, "campione grafico per ogni voce");
ok((await page.textContent("#avvisi")).includes("Strato 2: natura «terreno di riporto» non associata a un retino CARG"), "avviso per la natura non riconosciuta");
const CITAZIONE = "Simbologia / Dati cartografici: ISPRA – Servizio Geologico d'Italia, Progetto CARG";
const URL_CARG = "https://www.isprambiente.gov.it/it/pubblicazioni/periodici-tecnici/i-quaderni-serie-iii-del-sgi/carta-geologica-ditalia-alla-scala-1-50-000-aggiornamento-ed-integrazioni-delle-linee-guida-della-carta-geologica-ditalia-alla-scala-1-50-000-versione-1-0-2022";
const dich = await page.textContent("#colonna-dichiarazione");
ok(dich.includes("Retini in nero per scelta di SoilSite"), "dichiarazione sui retini");
ok(dich.includes(CITAZIONE) && dich.includes("licenza CC BY 4.0") && dich.includes(URL_CARG), "attribuzione ISPRA CARG a schermo, con URL");
ok(await page.$eval("#colonna-dichiarazione", (p) => p.scrollWidth <= p.clientWidth), "URL a capo a schermo, entro la sezione");

// pixel della colonna sullo stesso canvas del profilo: stessa scala delle profondità
const misura = () => page.evaluate(() => {
  const c = window.__soilsite.grafico, ctx = c.ctx, r = window.devicePixelRatio, y = c.scales.y;
  const col = c.$colonna; // { x0, x1 } in px CSS, impostati dal disegno
  const px = (x, yy) => ctx.getImageData(Math.round(x * r), Math.round(yy * r), 1, 1).data;
  const scuri = (y0, y1) => { let k = 0, t = 0; for (let yy = y0; yy < y1; yy += 0.5) for (let x = col.x0 + 2; x < col.x1 - 2; x += 0.5) { const [R, G, B] = px(x, yy); t++; if (R + G + B < 700) k++; } return k / t; }; // pixel non bianchi (tratti sottili smussati)
  const firma = (y0, y1) => { const v = []; for (let yy = y0; yy < y1; yy += 0.5) { let s = 0; for (let x = col.x0 + 2; x < col.x1 - 2; x += 0.5) { const [R, G, B] = px(x, yy); if (R + G + B < 700) s++; } v.push(s); } return v.join(","); };
  const riga = (z) => { const yy = Math.round(y.getPixelForValue(z)); let k = 0, t = 0; for (let x = col.x0 + 1; x < col.x1 - 1; x++) { const [R, G, B] = px(x, yy); t++; if (R + G + B < 360) k++; } return k / t; };
  const blu = (z) => { const yy = Math.round(y.getPixelForValue(z)); let k = 0; for (let x = col.x0 + 1; x < col.x1 - 1; x++) { const [R, G, B] = px(x, yy); if (B > R + 40) k++; } return k; };
  const Y = (z) => y.getPixelForValue(z);
  // zone lontane dal riquadro con il numero dello strato (al centro della fascia)
  return { col, sopra1: scuri(Y(0.05), Y(0.4)), strato2: scuri(Y(1.25), Y(1.55)), strato3: scuri(Y(2.6), Y(3.0)),
    firma1: firma(Y(0.05), Y(0.4)), firma3: firma(Y(2.6), Y(2.95)), limite12: riga(1.2), limite23: riga(2.4), faldaColonna: blu(2.5),
    yLimite: [Y(1.2), Y(2.4)], yAreaTop: c.chartArea.top, xArea: c.chartArea.left };
});
let M = await misura();
ok(M.col.x1 < M.xArea, "colonna a sinistra dell'area del profilo, sullo stesso grafico");
ok(M.sopra1 > 0.03 && M.strato3 > 0.03, "retino presente negli strati riconosciuti: " + [M.sopra1, M.strato3]);
ok(M.strato2 < 0.005, "strato non riconosciuto bianco: " + M.strato2);
ok(M.firma1 !== M.firma3, "retino diverso tra limo argilloso e ghiaia sabbiosa");
ok(M.limite12 > 0.8 && M.limite23 > 0.8, "linea di cambio litologia ai limiti: " + [M.limite12, M.limite23]);
ok(M.faldaColonna > 5, "falda blu nella colonna: " + M.faldaColonna);
// allineamento: i limiti della colonna coincidono con le profondità del profilo (stessa scala y) e con le fasce del profilo
const fasce = await page.evaluate(() => window.__soilsite.grafico.$colonna.fasce.map((f) => [f.y0, f.y1]));
ok(Math.abs(fasce[0][1] - M.yLimite[0]) < 0.5 && Math.abs(fasce[1][1] - M.yLimite[1]) < 0.5 && Math.abs(fasce[0][0] - M.yAreaTop) < 0.5, "colonna allineata al profilo: " + JSON.stringify(fasce));
if (process.env.SCREENSHOT) await page.locator("#s-profilo").screenshot({ path: process.env.SCREENSHOT });

// aggiornamento: cambiando la natura dello strato 2 il retino compare
await page.fill("#strati tbody tr:nth-child(2) td:nth-child(4) input", "sabbia");
M = await misura();
ok(M.strato2 > 0.01, "strato 2 riconosciuto dopo la modifica: " + M.strato2);
ok(JSON.stringify(await page.$$eval("#colonna-legenda li", (li) => li.map((x) => x.textContent))) === JSON.stringify(["LA/AL – limo e argilla", "S – sabbia", "GS/SG – ghiaia e sabbia"]), "legenda aggiornata");
await page.fill("#strati tbody tr:nth-child(2) td:nth-child(4) input", "terreno di riporto");

// retino CARG scelto per strato (v0.5.1): menu con automatico, 16 retini e «nessuno»; la scelta prevale sulla natura
const sel2 = "#strati tbody tr:nth-child(2) select.retino-carg";
const voci = await page.$$eval(`${sel2} option`, (o) => o.map((x) => x.value));
ok(voci.length === 18 && voci[0] === "" && voci.includes("LA/AL") && voci.at(-1) === "nessuno", "voci del menu: " + voci);
ok((await page.textContent("#strati tbody tr:nth-child(2) .retino-esito")) === "→ non riconosciuto", "esito automatico accanto al menu");
await page.selectOption(sel2, "GS/SG");
M = await misura();
ok(M.strato2 > 0.01, "strato 2 con il retino scelto: " + M.strato2);
ok(!(await page.textContent("#avvisi")).includes("Strato 2: natura"), "nessun avviso con il retino scelto");
ok(await page.evaluate(() => window.__soilsite.prova.strati[1].retino_carg) === "GS/SG", "scelta salvata nello strato");
await page.selectOption(sel2, "nessuno");
M = await misura();
ok(M.strato2 < 0.005 && !(await page.textContent("#avvisi")).includes("Strato 2: natura"), "«nessuno»: fascia bianca senza avviso");
ok((await page.$$eval("#colonna-legenda li", (li) => li.map((x) => x.textContent))).includes("nessun retino (scelta)"), "legenda con «nessun retino»");
await page.selectOption(sel2, "");
ok(await page.evaluate(() => !("retino_carg" in window.__soilsite.prova.strati[1])), "automatico: campo assente dal file");
ok((await page.textContent("#avvisi")).includes("Strato 2: natura «terreno di riporto» non associata"), "automatico: avviso di nuovo presente");

// stampa: colonna nell'immagine del profilo, legenda dei retini e dichiarazione
await page.evaluate(() => { window.print = () => {}; });
await page.click("#stampa-avvia");
ok((await page.$$("#stampa .legenda-retini li")).length === 3, "legenda dei retini in stampa");
ok((await page.textContent("#stampa")).includes("Retini in nero per scelta di SoilSite"), "dichiarazione in stampa");
const stampa = await page.evaluate(async () => {
  const img = document.querySelector("#stampa img.profilo"); await img.decode();
  const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext("2d"); g.drawImage(img, 0, 0);
  const s = window.__soilsite.ultimaColonnaStampa; // { x0, x1, yFalda, y2a, y2b } in px dell'immagine
  const px = (x, y) => g.getImageData(Math.round(x), Math.round(y), 1, 1).data;
  let scuri = 0, bianchi = 0, blu = 0;
  for (let x = s.x0 + 4; x < s.x1 - 4; x++) { const [R, G, B] = px(x, s.y1m - 30); if (R + G + B < 700) scuri++; }
  for (let y = s.y2a + 4; y < s.y2b - 4; y += 2) for (let x = s.x0 + 4; x < s.x1 - 4; x += 2) { const [R, G, B] = px(x, y); if (R + G + B < 700 && !(Math.abs(y - (s.y2a + s.y2b) / 2) < 20)) bianchi++; } // escluso il riquadro del numero
  for (let x = s.x0 + 2; x < s.x1 - 2; x++) { const [R, G, B] = px(x, s.yFalda); if (B > R + 40) blu++; }
  return { scuri, bianchi, blu };
});
ok(stampa.scuri > 0 && stampa.bianchi === 0 && stampa.blu > 5, "colonna nell'immagine stampata: " + JSON.stringify(stampa));
await page.emulateMedia({ media: "print" });
const pdfPath = process.env.PDF ?? join(mkdtempSync(join(tmpdir(), "soilsite-")), "colonna.pdf");
// in stampa la nota con l'URL va a capo e resta entro i margini del documento
const margini = await page.evaluate(() => {
  const p = [...document.querySelectorAll("#stampa .st-nota")].find((x) => x.textContent.includes("isprambiente"));
  const doc = document.getElementById("stampa").getBoundingClientRect();
  return { trovata: !!p, interno: p ? p.scrollWidth <= p.clientWidth : false, destra: p ? p.getBoundingClientRect().right <= doc.right + 0.5 : false };
});
ok(margini.trovata && margini.interno && margini.destra, "URL a capo in stampa, entro i margini: " + JSON.stringify(margini));
await page.pdf({ path: pdfPath, preferCSSPageSize: true, printBackground: true });
const testo = execFileSync("pdftotext", ["-layout", pdfPath, "-"]).toString();
ok(testo.includes("LA/AL – limo e argilla") && testo.includes("non riconosciuto"), "legenda dei retini nel PDF");
ok(testo.replace(/\s+/g, " ").includes(CITAZIONE) && testo.includes("CC BY 4.0"), "attribuzione ISPRA CARG nel PDF");
ok(testo.replace(/\s+/g, "").includes(URL_CARG), "URL della pagina originale nel PDF");
for (const v of ["R_pd", "q_d", "bozza"]) ok(!testo.includes(v), `«${v}» assente dal PDF`);
await page.emulateMedia({ media: "screen" });
ok(!/"retino"|"fasce"|"colonna"/.test(await page.evaluate(() => JSON.stringify(window.__soilsite.prova))), "nulla salvato nella prova");

ok(esterne.length === 0, "nessuna richiesta esterna: " + esterne.join(" | "));
ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok colonna nel browser:", n, "controlli");
