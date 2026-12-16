// Controllo nel browser del N_SPT,eq dichiarato da β (specifica approvata il 08/12/2026, claude/soilsite-nspteq-specifica.md).
// Uso: node test/browser/nspteq.browser.mjs <cartella dell'app> [percorso di Chrome]
// Variabile facoltativa: SCREENSHOT (tabella delle letture).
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

// DPSH-B (β = 1,512): letture valide, preforo, rifiuto, mancante
await page.evaluate(() => {
  const p = window.__soilsite.prova; p.cantiere = "Esempio"; p.id = "DP1";
  Object.assign(p.strumento, { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2,
    E_R_percento: 60, E_R_origine: "misurato", E_R_motivazione: "certificato di taratura n. 1" });
  const L = (z, N, stato = "valida") => ({ z_m: z, N: stato === "valida" ? N : null, Nr: stato === "valida" ? 0 : null, stato });
  p.letture = [L(0.2, null, "preforo"), L(0.4, 10), L(0.6, 25), L(0.8, null, "rifiuto"), L(1.0, null, "mancante")];
  window.__soilsite.imposta(p);
});
const intest = await page.$$eval("#letture thead tr:last-child th", (th) => th.map((x) => x.textContent));
// v0.4 (10/12/2026): N_SPT,eq non è più una colonna della vista principale; compare nel dettaglio di (N1)60,E
ok(!intest.some((h) => h.startsWith("N_SPT,eq")) && intest.includes("(N1)60,E"), "intestazione: " + intest);
ok(intestazioniN60NonAmmesse(intest).length === 0 && !intest.some((h) => /β/.test(h)), "nessuna colonna N60/(N1)60 non ammessa né β: " + intest);
const dettagli = () => page.$$eval("#letture tbody td.n160e", (td) => td.map((x) => x.title));
// dalla v0.4.2 la colonna Avviso contiene in coda anche gli avvisi di φ′, c_u ed E′: qui non si controllano
const senzaKM = (x) => x.split(" · ").filter((a) => !/^(φ′|c_u|E′)[: ]/.test(a)).join(" · ");
const avvisiCol = () => page.$$eval("#letture tbody td.avviso-n160e", (td) => td.map((x) => x.dataset.completo)).then((v) => v.map(senzaKM));
const celle = async () => (await dettagli()).map((d) => passo(d, "N_SPT,eq"));
const titoli = async () => (await avvisiCol());
let C = await celle();
ok(JSON.stringify(C) === JSON.stringify(["—", "15,1", "37,8", "—", "—"]), "valori: " + JSON.stringify(C));
const T = await titoli();
ok(T[0].includes("preforo") && T[3].includes("rifiuto") && T[4].includes("mancante"), "motivi: " + JSON.stringify(T));
// dichiarazione unica sotto le letture
const d = await page.textContent("#bozze-dichiarazione");
ok(d.includes("β di Pasqualini (1983, Tav. 11.2, p. 82) con la SPT di riferimento AGI 1977 e la convenzione C1 sulle masse") && d.includes("(N1)60,E, Dr, φ′, c_u, E′ e M derivano da una prova DP convertita in SPT e non sono valori misurati"), "dichiarazione unica: " + d);
ok(!(await page.$("#nspteq-dichiarazione")), "nessuna dicitura separata di N_SPT,eq");
// dicitura di β (Pasqualini 1983, approvata il 17/12/2026)
ok((await page.textContent("#beta")).includes("N_SPT,eq è un valore normalizzato, non una misura SPT"), "dicitura di β approvata il 17/12/2026");

// N modificato in tabella: valore aggiornato; N vuoto: cella vuota con «N da inserire»
const inpN = page.locator("#letture tbody tr:nth-child(2) td:nth-child(2) input");
await inpN.fill("20"); C = await celle(); ok(C[1] === "30,2", "N = 20: " + C[1]);
// N vuoto: errore bloccante dell'app («N da inserire»), colonna sospesa come tensioni e R_pd
await inpN.fill(""); C = await celle();
ok(C.every((x) => x === "—") && (await titoli())[1] === "dati con errori", "N vuoto: " + JSON.stringify(C));
ok((await page.textContent("#errori")).includes("N da inserire"), "errore «N da inserire»");
await inpN.fill("10");
// preset AGI 1977 (passo 0,30 m) con letture ogni 0,20 m: nessun valore (D6, 09/12/2026)
await page.click("text=Applica preset AGI 1977");
C = await celle(); ok(C.every((x) => x === "—"), "preset AGI 1977, Δ ≠ passo: " + JSON.stringify(C));
ok((await titoli())[1].endsWith("intervallo di conteggio Δ diverso dal passo di calcolo (Δ 0,2 m, passo 0,3 m)"), "motivo D6: " + (await titoli())[1]);
// passo portato a 0,20 m: β = 1,143 · 0,30/0,20 = 1,715 → N = 10 dà 17,2
await page.locator("#strumento label", { hasText: "Passo di misura" }).locator("input").fill("0,2");
C = await celle(); ok(C[1] === "17,2" && C[2] === "42,9", "preset AGI 1977 con passo 0,20 m: " + JSON.stringify(C));
// dato dello strumento mancante: colonna vuota con il motivo di β
await page.locator("#strumento label", { hasText: "Area della punta" }).locator("input").fill("");
C = await celle(); ok(C.every((x) => x === "—"), "β non calcolata: " + JSON.stringify(C));
ok((await titoli())[1].includes("β non calcolata (manca: area della punta)"), "motivo di β: " + (await titoli())[1]);
await page.locator("#strumento label", { hasText: "Area della punta" }).locator("input").fill("0,002");

if (process.env.SCREENSHOT) await page.locator("#s-letture").screenshot({ path: process.env.SCREENSHOT });

// nulla salvato, niente in stampa
const salvato = await page.evaluate(() => JSON.stringify(window.__soilsite.prova));
ok(!/N_SPT|nspt/.test(salvato), "N_SPT,eq non salvato nella prova");
await page.evaluate(() => window.__soilsite.preparaStampa());
const st = await page.textContent("#stampa");
ok(st.includes("N_SPT,eq"), "N_SPT,eq nel rapporto (v1.0.4)");

ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok nspteq nel browser:", n, "controlli");
