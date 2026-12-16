// Controllo nel browser di φ′, c_u ed E′ in bozza (specifica approvata il 10/12/2026, claude/soilsite-v042-km1990-specifica.md).
// Uso: node test/browser/km1990.browser.mjs <cartella dell'app> [percorso di Chrome]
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

// DPSH-B, E_R 60 % (N = 10 → N60,E = 15,12); γ = γsat = 20 kN/m³, falda non rilevata: σ′v0 = 4, 50, 100, 260, 350 kPa
await page.evaluate(() => {
  const p = window.__soilsite.prova; p.cantiere = "Esempio"; p.id = "DP1";
  Object.assign(p.strumento, { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2,
    E_R_percento: 60, E_R_origine: "misurato", E_R_motivazione: "certificato di taratura n. 1" });
  p.strati = [{ id: "1", z_da_m: 0, z_a_m: 25, natura: "sabbia", gamma_kN_m3: 20, gamma_sat_kN_m3: 20, note: "", caso_E: null }];
  p.falda.non_rilevata = true;
  const L = (z, N, stato = "valida") => ({ z_m: z, N: stato === "valida" ? N : null, Nr: stato === "valida" ? 0 : null, stato });
  p.letture = [L(0.2, 10), L(2.3, null, "mancante"), L(2.5, 10), L(4.8, null, "mancante"), L(5.0, 10),
    L(12.8, null, "mancante"), L(13.0, 10), L(17.3, null, "mancante"), L(17.5, 10)];
  window.__soilsite.imposta(p);
});
const AV_Z = "φ′: z < 2 m, correlazione da non usare a profondità molto basse (Kulhawy & Mayne 1990, p. 4-14)";
const AV_CU = "c_u: strato senza limo, argilla o torba; l'eq. 4-59 è per terreni coesivi (Kulhawy & Mayne 1990, p. 4-53)";
const intest = await page.$$eval("#letture thead tr:last-child th", (th) => th.map((x) => x.textContent));
const iDr = intest.indexOf("Dr (%)");
ok(iDr >= 0 && JSON.stringify(intest.slice(iDr, iDr + 6)) === JSON.stringify(["Dr (%)", "φ′ (°)", "c_u (kPa)", "E′ (MPa)", "M (MPa)", "Avviso"]),
  "colonne dopo Dr: " + intest);
ok(intestazioniN60NonAmmesse(intest).length === 0, "intestazioni N60 non ammesse: " + intestazioniN60NonAmmesse(intest));
const col = (cls) => page.$$eval(`#letture tbody td.${cls}`, (td) => td.map((x) => x.textContent));
const tit = (cls) => page.$$eval(`#letture tbody td.${cls}`, (td) => td.map((x) => x.title));
const avvisi = () => page.$$eval("#letture tbody td.avviso-n160e", (td) => td.map((x) => x.dataset.completo));
ok(JSON.stringify(await col("phi")) === JSON.stringify(["46,5", "—", "41,3", "—", "37,7", "—", "31,4", "—", "29,3"]), "φ′: " + await col("phi"));
ok(JSON.stringify(await col("cu")) === JSON.stringify(["91,9", "—", "91,9", "—", "91,9", "—", "91,9", "—", "91,9"]), "c_u: " + await col("cu"));
ok((await col("e")).every((x) => x === "—"), "E′ senza caso: " + await col("e"));
const t = await tit("e");
ok(t[0] === "caso di E′ non scelto per lo strato 1" && t[1].startsWith("N60,E non calcolato: "), "motivo di E′ nel suggerimento: " + JSON.stringify(t.slice(0, 2)));
let A = await avvisi();
ok(A[0].endsWith(" · " + AV_Z + " · " + AV_CU) && A[2] === AV_CU && !A.some((x) => x.includes("caso di E′")), "Avviso: " + JSON.stringify(A.slice(0, 3)));
ok(A[1].startsWith("N60,E non calcolato: ") && !A[1].includes(" · "), "motivo una sola volta: " + A[1]);
ok(A[8].startsWith("C_N non calcolato: ") && A[8].endsWith(" · " + AV_CU), "oltre 300 kPa: φ′ e c_u calcolati: " + A[8]);

// colonna Avviso compatta (v0.4.2): etichette brevi con il numero di avvisi; testo completo nel suggerimento e nell'elenco espandibile
const sint = await page.$$eval("#letture tbody td.avviso-n160e", (td) => td.map((x) => ({
  breve: x.querySelector("summary")?.textContent ?? "", titolo: x.title, voci: [...x.querySelectorAll("li")].map((l) => l.textContent),
  aperto: x.querySelector("details")?.open ?? null })));
ok(sint[0].breve === "3 σ′v0 fuori 49–245 kPa · φ′: z < 2 m · c_u: strato granulare", "etichette brevi: " + sint[0].breve);
ok(sint[0].titolo === A[0].split(" · ").join("\n") && sint[0].voci.length === 3 && sint[0].voci[1] === AV_Z && sint[0].aperto === false,
  "testo completo nel suggerimento e nell'elenco chiuso: " + JSON.stringify(sint[0]));
ok(sint[1].breve === "1 lettura mancante", "motivo in breve: " + sint[1].breve);
// righe di altezza normale: nessuna riga oltre 60 px con gli avvisi chiusi
const alt = await page.$$eval("#letture tbody tr", (tr) => tr.map((r) => Math.round(r.getBoundingClientRect().height)));
ok(alt.every((h) => h <= 60), "altezza delle righe: " + alt);
// intestazioni delle colonne in bozza su due righe al massimo (nome; unità e «bozza»)
const hth = await page.$$eval("#letture thead th.num", (th) => th.map((x) => [x.textContent, Math.round(x.getBoundingClientRect().height)]));
const riga = await page.$eval("#letture thead tr:last-child th", (x) => parseFloat(getComputedStyle(x).lineHeight) || 18);
ok(hth.every(([, h]) => h <= 2 * riga + 16), "intestazioni: " + JSON.stringify(hth));
// apertura da tastiera: Tab sul riepilogo e Invio
await page.focus("#letture tbody tr:first-child td.avviso-n160e summary");
await page.keyboard.press("Enter");
ok(await page.$eval("#letture tbody tr:first-child td.avviso-n160e details", (d) => d.open), "elenco aperto con la tastiera");
await page.keyboard.press("Enter");
ok(!(await page.$eval("#letture tbody tr:first-child td.avviso-n160e details", (d) => d.open)), "elenco richiuso");

// selettore del caso nella tabella degli strati
const opz = await page.$$eval("#strati select.caso-e option", (o) => o.map((x) => [x.value, x.textContent]));
ok(JSON.stringify(opz) === JSON.stringify([["", "— da scegliere"], ["con_fini", "sabbie con fini (k = 5)"],
  ["pulite_NC", "sabbie pulite NC (k = 10)"], ["pulite_OC", "sabbie pulite OC (k = 15)"]]), "opzioni: " + JSON.stringify(opz));
const intStrati = await page.$$eval("#strati thead th", (th) => th.map((x) => x.textContent));
ok(intStrati.includes("Caso di E′ (Kulhawy & Mayne 1990, eq. 5-26)"), "intestazione degli strati: " + intStrati);
await page.selectOption("#strati select.caso-e", "pulite_OC");
ok(JSON.stringify(await col("e")) === JSON.stringify(["23,0", "—", "23,0", "—", "23,0", "—", "23,0", "—", "23,0"]), "E′ OC: " + await col("e"));
ok(await page.evaluate(() => window.__soilsite.prova.strati[0].caso_E) === "pulite_OC", "caso salvato nella prova");
await page.selectOption("#strati select.caso-e", "con_fini");
ok((await col("e"))[0] === "7,7", "E′ con fini");

// dichiarazione unica con la frase su φ′, c_u ed E′
const d = await page.textContent("#bozze-dichiarazione");
ok(d.includes("φ′, c_u, E′ e M derivano da N60,E con le correlazioni di Kulhawy & Mayne (1990), EPRI EL-6800") && d.endsWith("in una relazione geotecnica."), "dichiarazione: " + d);

// strato argilloso: avvisi di φ′ ed E′, nessuno su c_u
await page.evaluate(() => { const p = window.__soilsite.prova; p.strati[0].natura = "argilla"; window.__soilsite.imposta(p); });
A = await avvisi();
ok(A[4].includes("φ′: strato con componente coesiva") && A[4].includes("E′: strato senza sabbia") && !A[4].includes("c_u:"), "argilla: " + A[4]);

if (process.env.SCREENSHOT) await page.locator("#s-letture").screenshot({ path: process.env.SCREENSHOT });

// valori mai salvati; caso_E nel file; niente in stampa
const salvato = await page.evaluate(() => JSON.stringify(window.__soilsite.prova));
ok(salvato.includes('"caso_E":"con_fini"') && !/"phi"|"S_u"|"E_ds"|Kulhawy/.test(salvato), "nel file solo caso_E");
await page.uncheck("#stampa-parametri"); // v1.0.4: rapporto base (parametri inclusi per impostazione)
await page.evaluate(() => window.__soilsite.preparaStampa());
const st = await page.$eval("#stampa", (e) => { const c = e.cloneNode(true); c.querySelectorAll(".st-dichiarazioni, .st-differenze").forEach((x) => x.remove()); return c.textContent; });
await page.check("#stampa-parametri");
ok(!st.includes("φ′") && !st.includes("c_u") && !st.includes("E′") && !st.includes("Kulhawy"), "esclusi dalla stampa");

ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok km1990 nel browser:", n, "controlli");
