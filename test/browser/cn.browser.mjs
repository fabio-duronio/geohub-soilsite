// Controllo nel browser del fattore C_N (specifica approvata il 09/12/2026, claude/soilsite-n1-specifica.md).
// Uso: node test/browser/cn.browser.mjs <cartella dell'app> [percorso di Chrome]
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


// un solo strato γ = γsat = 20 kN/m³, falda non rilevata: σ′v0 = 20·z → 20, 50, 100, 200, 250, 300, 350 kPa
await page.evaluate(() => {
  const p = window.__soilsite.prova; p.cantiere = "Esempio"; p.id = "DP1";
  Object.assign(p.strumento, { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 2.5, // passo = tratto delle letture da 5 m
    E_R_percento: 60, E_R_origine: "misurato", E_R_motivazione: "certificato di taratura n. 1" });
  p.strati = [{ id: "1", z_da_m: 0, z_a_m: 20, natura: "sabbia", gamma_kN_m3: 20, gamma_sat_kN_m3: 20, note: "" }];
  p.falda.non_rilevata = true;
  const L = (z, stato = "valida") => ({ z_m: z, N: stato === "valida" ? 5 : null, Nr: stato === "valida" ? 0 : null, stato });
  p.letture = [L(1), L(2.5, "mancante"), L(5), L(10, "rifiuto"), L(12.5), L(15, "mancante"), L(17.5)];
  window.__soilsite.imposta(p);
});
const intest = await page.$$eval("#letture thead tr:last-child th", (th) => th.map((x) => x.textContent));
// v0.4 (10/12/2026): C_N non è più una colonna della vista principale; compare nel dettaglio di (N1)60,E
ok(!intest.includes("C_N") && intest.includes("(N1)60,E"), "intestazione: " + intest);
ok(intestazioniN60NonAmmesse(intest).length === 0, "nessuna colonna N60/(N1)60 non ammessa: " + intest);
const dettagli = () => page.$$eval("#letture tbody td.n160e", (td) => td.map((x) => x.title));
// dal 10/12/2026 la colonna Avviso riporta anche gli avvisi di Dr (claude/soilsite-dr-specifica.md): qui si controlla solo C_N
// dalla v0.4.2 la colonna Avviso contiene in coda anche gli avvisi di φ′, c_u ed E′: qui non si controllano
const senzaKM = (x) => x.split(" · ").filter((a) => !/^(φ′|c_u|E′)[: ]/.test(a)).join(" · ");
const senzaDr = (x) => senzaKM(x).split(" · ").filter((a) => !/^(Dr|σ′v0) fuori da .*\(Skempton 1986, p\. 446\)$/.test(a)).join(" · ");
const avvisiCol = async () => (await page.$$eval("#letture tbody td.avviso-n160e", (td) => td.map((x) => x.dataset.completo))).map(senzaDr);
const celle = async () => (await dettagli()).map((d) => passo(d, "C_N"));
let C = await celle();
ok(JSON.stringify(C) === JSON.stringify(["1,700", "1,414", "1,000", "0,707", "0,632", "0,577", "—"]), "valori di C_N nel dettaglio: " + JSON.stringify(C));
let A = await avvisiCol();
ok(A[2] === "" && A[4].includes("200 kPa") && A[4].includes("Youd, Idriss et al. 2001, p. 820"), "avviso di C_N: " + JSON.stringify(A));
ok(A[6].startsWith("C_N non calcolato: ") && A[6].includes("300 kPa") && A[6].includes("eq. 9"), "motivo oltre 300 kPa: " + A[6]);
const d = await page.textContent("#bozze-dichiarazione");
ok(d.includes("Youd, Idriss et al. (2001), eq. (9), con C_N ≤ 1,7"), "dichiarazione unica: " + d);
ok(!(await page.$("#cn-dichiarazione")), "nessuna dichiarazione separata di C_N");

// falda non dichiarata: «—» con motivo, mai 0
await page.evaluate(() => { const p = window.__soilsite.prova; p.falda.non_rilevata = false; window.__soilsite.imposta(p); });
C = await celle(); A = await avvisiCol();
ok(C.every((x) => x === "—") && [2, 4, 6].every((i) => A[i] === "C_N non calcolato: σ′v0 non calcolata: falda non dichiarata"),
  "falda non dichiarata: " + JSON.stringify([C, A]));
// falda a 5 m: z = 12,5 m → σ′v0 = 250 − 9,81·7,5 = 176,425 kPa → C_N = 0,753, senza avviso
await page.evaluate(() => { const p = window.__soilsite.prova; p.falda.quota_m = 5; window.__soilsite.imposta(p); });
C = await celle(); A = await avvisiCol(); ok(C[4] === "0,753" && A[4] === "", "falda a 5 m: " + JSON.stringify([C, A]));

if (process.env.SCREENSHOT) await page.locator("#s-letture").screenshot({ path: process.env.SCREENSHOT });

// nulla salvato, niente in stampa
const salvato = await page.evaluate(() => JSON.stringify(window.__soilsite.prova));
ok(!/C_N|"cn/.test(salvato), "C_N non salvato nella prova");
await page.uncheck("#stampa-parametri"); // v1.0.4: rapporto base (parametri inclusi per impostazione)
await page.evaluate(() => window.__soilsite.preparaStampa());
const st = await page.$eval("#stampa", (e) => { const c = e.cloneNode(true); c.querySelectorAll(".st-dichiarazioni, .st-differenze").forEach((x) => x.remove()); return c.textContent; });
await page.check("#stampa-parametri");
ok(!st.includes("C_N") && !st.includes("Youd"), "C_N escluso dalla stampa");

ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok cn nel browser:", n, "controlli");
