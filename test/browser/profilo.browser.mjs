// Controllo nel browser del profilo N/profondità (richiede playwright-core e Chrome).
// Uso: node test/browser/profilo.browser.mjs <cartella dell'app> [percorso di Chrome]
// Variabile facoltativa: SCREENSHOT (sezione «Profilo N/profondità»).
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
const origine = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
const errori = [], esterne = [];
page.on("pageerror", (e) => errori.push(e.message));
page.on("request", (r) => !r.url().startsWith(origine) && esterne.push(r.url()));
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

ok(await page.evaluate(() => typeof Chart === "function" && Chart.version === "4.4.4"), "Chart.js 4.4.4 caricato");
ok(await page.evaluate(() => !!window.__soilsite.grafico), "grafico creato all'avvio");
const id0 = await page.evaluate(() => window.__soilsite.grafico.id);

// esempio: preforo, rifiuto, mancante; lettura a 1,4 m (tratto 1,0–1,4 dal rifiuto) a cavallo del limite a 1,2 m; falda a 2,5 m
await page.evaluate(() => {
  const p = window.__soilsite.prova;
  p.cantiere = "Esempio"; p.id = "DP1"; p.strumento.passo_m = 0.2;
  const L = (z, N, stato = "valida") => ({ z_m: z, N: stato === "valida" ? N : null, Nr: stato === "valida" ? 0 : null, stato });
  p.letture = [L(0.2, null, "preforo"), L(0.4, 3), L(0.6, 4), L(0.8, 5), L(1.0, null, "rifiuto"), L(1.4, 9), L(1.6, null, "mancante"), L(1.8, 11)];
  p.strati = [
    { id: "1", z_da_m: 0, z_a_m: 1.2, natura: "limo argilloso", gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "" },
    { id: "2", z_da_m: 1.2, z_a_m: 3.0, natura: "sabbia limosa", gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "" }];
  p.falda.quota_m = 2.5;
  window.__soilsite.imposta(p);
});
// riepilogo dei dataset: etichetta → [punti non nulli, tratteggio, colore, stile del punto]
const ds = () => page.evaluate(() => Object.fromEntries(window.__soilsite.grafico.data.datasets.map((d) =>
  [d.label, { punti: d.data.filter((x) => x.x !== null).map((x) => [x.x, Math.round(x.y * 1000) / 1000]), dash: (d.borderDash ?? []).join(","), colore: d.borderColor, stilePunto: d.pointStyle }])));
let D = await ds();
ok(JSON.stringify(Object.keys(D)) === JSON.stringify(["letture nelle statistiche", "a cavallo, senza scelta", "esclusa", "non assegnata", "tratto nullo o non definito", "rifiuto", "mancante"]), "dataset: " + Object.keys(D));
// gradini: 3 su 0,2–0,4; raccordo e 4 su 0,4–0,6; raccordo e 5 su 0,6–0,8; 11 su 1,6–1,8 (dopo il mancante, nessun raccordo)
ok(JSON.stringify(D["letture nelle statistiche"].punti) === JSON.stringify([[3, 0.2], [3, 0.4], [4, 0.4], [4, 0.6], [5, 0.6], [5, 0.8], [11, 1.6], [11, 1.8]]),
  "gradini nelle statistiche: " + JSON.stringify(D["letture nelle statistiche"].punti));
ok(JSON.stringify(D["a cavallo, senza scelta"].punti) === JSON.stringify([[9, 1], [9, 1.4]]), "gradino a cavallo 1,0–1,4 m, senza raccordo dopo il rifiuto");
// vuoto dopo il rifiuto (0,8–1,0) e dopo il mancante (1,4–1,6): la linea è interrotta (punto nullo) prima del gradino successivo
const interruzioni = await page.evaluate(() => window.__soilsite.grafico.data.datasets[0].data.map((x) => x.x === null ? "|" : `${x.x}@${Math.round(x.y * 10) / 10}`).join(" "));
ok(interruzioni === "3@0.2 3@0.4 4@0.4 4@0.6 5@0.6 5@0.8 | 11@1.6 11@1.8", "vuoti nel profilo: " + interruzioni);
ok((await page.textContent("#s-profilo")).includes("Dopo un rifiuto, il conteggio successivo riparte dalla profondità registrata del rifiuto."), "dichiarazione sul rifiuto nella guida del profilo");
ok(D["letture nelle statistiche"].dash === "" && D["a cavallo, senza scelta"].dash !== "" && D["esclusa"].dash !== "" && D["non assegnata"].dash !== ""
  && D["a cavallo, senza scelta"].dash !== D["non assegnata"].dash, "linea piena, tratteggio e puntini distinti");
ok(D["a cavallo, senza scelta"].colore !== D["letture nelle statistiche"].colore, "colore distinto per la lettura a cavallo");
ok(JSON.stringify(D.rifiuto.punti) === "[[15,1]]" && D.rifiuto.stilePunto === "triangle", "rifiuto: triangolo al bordo destro");
ok(JSON.stringify(D.mancante.punti) === "[[0,1.6]]" && D.mancante.stilePunto === "circle", "mancante: cerchio su N = 0");
const assi = await page.evaluate(() => { const s = window.__soilsite.grafico.options.scales; return { x: [s.x.min, s.x.max, s.x.position, s.x.title.text], y: [s.y.min, s.y.max, s.y.reverse, s.y.title.text] }; });
ok(JSON.stringify(assi) === JSON.stringify({ x: [0, 15, "top", "N (colpi per tratto)"], y: [0, 3, true, "Profondità z (m)"] }), "assi: " + JSON.stringify(assi));
const legenda = await page.$$eval("#profilo-legenda li", (li) => li.map((x) => x.textContent));
ok(JSON.stringify(legenda) === JSON.stringify(["letture nelle statistiche", "a cavallo, senza scelta", "esclusa", "non assegnata", "tratto nullo o non definito", "preforo", "rifiuto (R)", "mancante", "falda"]), "legenda: " + legenda);
ok((await page.$$("#profilo-legenda li svg")).length === 9, "campione grafico per ogni voce della legenda");
const fondoSchermo = await fondoCampione(page.locator("#profilo-legenda li").filter({ hasText: /^preforo$/ }).locator("svg"));
ok(fondoSchermo > 20, "campione «preforo» campito nella legenda a schermo: " + fondoSchermo + " pixel");
// fascia del preforo e linea di falda disegnate sul grafico (campionamento dei pixel)
const pixel = await page.evaluate(() => {
  const c = window.__soilsite.grafico, ctx = c.ctx, r = window.devicePixelRatio;
  const grigio = (x, y) => { const [R, G, B] = ctx.getImageData(Math.round(x * r), Math.round(y * r), 1, 1).data; return R < 235 && Math.abs(R - G) < 12 && Math.abs(G - B) < 12; };
  const blu = (x, y) => { const [R, G, B] = ctx.getImageData(Math.round(x * r), Math.round(y * r), 1, 1).data; return B > R + 40; };
  const x0 = c.scales.x.getPixelForValue(0), yP = c.scales.y.getPixelForValue(0.1), yF = c.scales.y.getPixelForValue(2.5);
  let preforo = 0, falda = 0;
  for (let dx = 1; dx < 14; dx++) if (grigio(x0 + dx, yP)) preforo++;
  for (let x = c.chartArea.left + 5; x < c.chartArea.right - 5; x += 3) if (blu(x, yF)) falda++;
  return { preforo, falda };
});
ok(pixel.preforo > 0, "fascia del preforo disegnata");
ok(pixel.falda > 10, "linea di falda disegnata: " + pixel.falda);

if (process.env.SCREENSHOT) await page.locator("#s-profilo").screenshot({ path: process.env.SCREENSHOT });

// aggiornamento senza ricreare il grafico: modifica di N, scelta dello strato, eliminazione di uno strato, falda
await page.fill("#letture tbody tr:nth-child(8) td:nth-child(2) input", "17");
D = await ds(); ok(D["letture nelle statistiche"].punti.at(-1)[0] === 17, "N modificato");
ok(await page.evaluate(() => window.__soilsite.grafico.options.scales.x.max) === 20, "asse N aggiornato a 20");
await page.selectOption("#letture tbody tr:nth-child(6) td.strato select", "2");
D = await ds(); ok(D["a cavallo, senza scelta"].punti.length === 0 && D["letture nelle statistiche"].punti.some(([x, y]) => x === 9 && y === 1), "lettura scelta: linea piena");
await page.selectOption("#letture tbody tr:nth-child(6) td.strato select", "esclusa");
D = await ds(); ok(JSON.stringify(D.esclusa.punti) === JSON.stringify([[9, 1], [9, 1.4]]), "lettura esclusa: tratteggio grigio");
await page.click("#strati tbody tr:nth-child(2) button.x");
D = await ds(); ok(JSON.stringify(D["non assegnata"].punti.at(-1)) === "[17,1.8]", "lettura fuori dagli strati: puntini");
ok(await page.evaluate(() => window.__soilsite.grafico.options.scales.y.max) === 2, "asse profondità aggiornato");
await page.fill("#falda input", "4,5");
ok(await page.isVisible("#profilo-nota") && (await page.textContent("#profilo-nota")).includes("4,5 m"), "falda sotto l'asse: nota");
// errori nei dati: grafico sospeso con messaggio; corretti: grafico di nuovo visibile, stessa istanza
await page.fill("#letture tbody tr:nth-child(3) td:nth-child(1) input", "0,1");
ok(await page.isVisible("#profilo-messaggio") && await page.isHidden("#profilo-contenitore"), "grafico sospeso con errori");
await page.fill("#letture tbody tr:nth-child(3) td:nth-child(1) input", "0,6");
ok(await page.isHidden("#profilo-messaggio") && await page.isVisible("#profilo-contenitore"), "grafico di nuovo visibile");
ok(await page.evaluate(() => window.__soilsite.grafico.id) === id0 && await page.evaluate(() => Object.keys(Chart.instances).length) === 2, "grafico mai ricreato (più il profilo a scelta, v1.0)");
// rivestimento: asse Np
await page.check("#strumento input[type=checkbox]");
// B01 (08/12/2026): alla prima attivazione Nr è vuoto e il grafico è sospeso finché non si compila
ok(await page.isVisible("#profilo-messaggio"), "Nr da inserire: grafico sospeso");
for (const tr of await page.$$("#letture tbody tr")) { const c = await tr.$$("td input"); if (c[2] && await c[2].isEnabled()) await c[2].fill("0"); }
ok(await page.evaluate(() => window.__soilsite.grafico.options.scales.x.title.text) === "Np (colpi punta per tratto)", "asse Np con rivestimento");
// nessun risultato del grafico nella prova
ok(!/"gradini"|"marcatori"|"asseX"/.test(await page.evaluate(() => JSON.stringify(window.__soilsite.prova))), "nessun dato del grafico nella prova");

ok(esterne.length === 0, "nessuna richiesta esterna: " + esterne.join(" | "));
ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok profilo nel browser:", n, "controlli");
