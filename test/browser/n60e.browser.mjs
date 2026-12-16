// Controllo nel browser di N60,E (specifica approvata il 09/12/2026, claude/soilsite-n60e-specifica.md).
// Uso: node test/browser/n60e.browser.mjs <cartella dell'app> [percorso di Chrome]
// Variabile facoltativa: SCREENSHOT (strumento e tabella delle letture).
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

// DPSH-B, passo 0,20 m: N_SPT,eq = 15,12 per N = 10
await page.evaluate(() => {
  const p = window.__soilsite.prova; p.cantiere = "Esempio"; p.id = "DP1";
  Object.assign(p.strumento, { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2 });
  const L = (z, N, stato = "valida") => ({ z_m: z, N: stato === "valida" ? N : null, Nr: stato === "valida" ? 0 : null, stato });
  p.letture = [L(0.2, 10), L(0.4, null, "mancante"), L(0.6, 20), L(0.85, 10)];
  window.__soilsite.imposta(p);
});
const intest = await page.$$eval("#letture thead tr:last-child th", (th) => th.map((x) => x.textContent));
// v0.4 (10/12/2026): N60,E non è più una colonna della vista principale; compare nel dettaglio di (N1)60,E
ok(!intest.includes("N60,E") && intest.includes("(N1)60,E"), "intestazione: " + intest);
ok(intestazioniN60NonAmmesse(intest).length === 0, "intestazioni N60 non ammesse: " + intestazioniN60NonAmmesse(intest));
const dettagli = () => page.$$eval("#letture tbody td.n160e", (td) => td.map((x) => x.title));
// dalla v0.4.2 la colonna Avviso contiene in coda anche gli avvisi di φ′, c_u ed E′: qui non si controllano
const senzaKM = (x) => x.split(" · ").filter((a) => !/^(φ′|c_u|E′)[: ]/.test(a)).join(" · ");
const avvisiCol = () => page.$$eval("#letture tbody td.avviso-n160e", (td) => td.map((x) => x.dataset.completo)).then((v) => v.map(senzaKM));
const celle = async () => (await dettagli()).map((d) => passo(d, "N60,E"));
const titoli = async () => (await avvisiCol()).map((x) => x.replace(/^N60,E non calcolato: /, ""));

// senza E_R: «—» con motivo, mai 0
let C = await celle(), T = await titoli();
ok(C.every((x) => x === "—") && T.every((x) => x === "E_R non dichiarato"), "senza E_R: " + JSON.stringify([C, T]));

// campi dello strumento
const campoER = page.locator("#strumento label", { hasText: "Rapporto energetico E_R" }).locator("input");
const origine = page.locator("#strumento label", { hasText: "Origine di E_R" }).locator("select");
const motivazione = page.locator("#strumento label", { hasText: "Motivazione di E_R" }).locator("input");
ok(await campoER.count() === 1 && await origine.count() === 1 && await motivazione.count() === 1, "campi E_R nello Strumento");
ok(await campoER.inputValue() === "" && await origine.inputValue() === "", "nessun valore predefinito");
await campoER.fill("75");
C = await celle(); T = await titoli();
ok(C.every((x) => x === "—") && T.every((x) => x === "E_R senza origine o motivazione"), "senza origine: " + JSON.stringify([C, T]));
await origine.selectOption("misurato");
C = await celle(); ok(C.every((x) => x === "—"), "senza motivazione anche con «misurato»: " + JSON.stringify(C));
await motivazione.fill("certificato di taratura n. 1");
C = await celle(); T = await titoli();
ok(JSON.stringify(C) === JSON.stringify(["18,9", "—", "37,8", "—"]), "valori con E_R 75 %: " + JSON.stringify(C));
ok(T[1].startsWith("N_SPT,eq non calcolato: ") && T[1].includes("mancante"), "motivo ereditato (stato): " + T[1]);
ok(T[3].startsWith("N_SPT,eq non calcolato: ") && T[3].includes("passo"), "motivo ereditato (D6): " + T[3]);
await campoER.fill("60"); C = await celle(); ok(C[0] === "15,1", "E_R 60 %: " + C[0]);
await campoER.fill("100"); C = await celle(); ok(C[0] === "25,2", "E_R 100 %: " + C[0]);
// E_R oltre 100 %: errore di validazione, nessun valore
await campoER.fill("101");
const err = await page.textContent("#errori");
ok(err.includes("E_R non valido"), "errore E_R > 100: " + err);
C = await celle(); ok(C.every((x) => x === "—"), "nessun valore con E_R non valido: " + JSON.stringify(C));
await campoER.fill("75");

const d = await page.textContent("#bozze-dichiarazione");
ok(await page.isVisible("#bozze-dichiarazione") && d.includes("sola correzione energetica di Skempton (1986), eq. (8)")
  && d.includes("Non sono incluse correzioni per lunghezza delle aste, campionatore e diametro del foro"), "dichiarazione unica: " + d);
ok(!(await page.$("#n60e-dichiarazione")), "nessuna dichiarazione separata di N60,E");

if (process.env.SCREENSHOT) await page.locator("#s-letture").screenshot({ path: process.env.SCREENSHOT });

// E_R salvato come input; N60,E mai salvato; niente in stampa
const salvato = await page.evaluate(() => JSON.stringify(window.__soilsite.prova));
const s = JSON.parse(salvato).strumento;
ok(s.E_R_percento === 75 && s.E_R_origine === "misurato" && s.E_R_motivazione === "certificato di taratura n. 1", "E_R salvato: " + JSON.stringify(s));
ok(!/N60_E|N60,E/.test(salvato), "N60,E non salvato nella prova");
await page.uncheck("#stampa-parametri"); // v1.0.4: rapporto base (parametri inclusi per impostazione)
await page.evaluate(() => window.__soilsite.preparaStampa());
const st = await page.$eval("#stampa", (e) => { const c = e.cloneNode(true); c.querySelectorAll(".st-dichiarazioni, .st-differenze").forEach((x) => x.remove()); return c.textContent; });
await page.check("#stampa-parametri");
ok(!st.includes("N60,E") && !st.includes("E_R") && !st.includes("Skempton"), "N60,E ed E_R esclusi dalla stampa");

ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok n60e nel browser:", n, "controlli");
