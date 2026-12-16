// Controllo nel browser di (N1)60,E (specifica approvata il 09/12/2026, claude/soilsite-n1-60e-specifica.md)
// e della vista principale delle voci in bozza (specifica approvata il 10/12/2026, claude/soilsite-v04-vista-bozze-specifica.md).
// Uso: node test/browser/n160e.browser.mjs <cartella dell'app> [percorso di Chrome]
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

// DPSH-B, E_R 60 % (N60,E = 15,12 per N = 10); γ = γsat = 20 kN/m³, falda non rilevata: σ′v0 = 4, 50, 100, 250, 350 kPa
await page.evaluate(() => {
  const p = window.__soilsite.prova; p.cantiere = "Esempio"; p.id = "DP1";
  Object.assign(p.strumento, { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2,
    E_R_percento: 60, E_R_origine: "misurato", E_R_motivazione: "certificato di taratura n. 1" });
  p.strati = [{ id: "1", z_da_m: 0, z_a_m: 25, natura: "sabbia", gamma_kN_m3: 20, gamma_sat_kN_m3: 20, note: "" }];
  p.falda.non_rilevata = true;
  const L = (z, N, stato = "valida") => ({ z_m: z, N: stato === "valida" ? N : null, Nr: stato === "valida" ? 0 : null, stato });
  p.letture = [L(0.2, 10), L(2.3, null, "mancante"), L(2.5, 10), L(4.8, null, "mancante"), L(5.0, 10),
    L(12.3, null, "mancante"), L(12.5, 10), L(17.3, null, "mancante"), L(17.5, 10)];
  window.__soilsite.imposta(p);
});
const intest = await page.$$eval("#letture thead tr:last-child th", (th) => th.map((x) => x.textContent));
// vista principale (v0.4, specifica approvata il 10/12/2026): σ′v0, (N1)60,E, Avviso; C_N, N_SPT,eq, N60,E nel dettaglio
// dal 10/12/2026 tra (N1)60,E e Avviso c'è la colonna di Dr (claude/soilsite-dr-specifica.md);
// dalla v0.4.2 anche φ′, c_u ed E′ (claude/soilsite-v042-km1990-specifica.md)
ok(intest.includes("(N1)60,E") && intest.indexOf("Avviso") === intest.indexOf("(N1)60,E") + 6
  && intest[intest.indexOf("(N1)60,E") + 1] === "Dr (%)", "(N1)60,E, Dr, φ′, c_u, E′, Avviso: " + intest);
ok(intest.indexOf("σ′v0 (kPa)") >= 0 && intest.indexOf("σ′v0 (kPa)") < intest.indexOf("(N1)60,E"), "σ′v0 prima di (N1)60,E: " + intest);
for (const h of ["C_N", "N60,E", "N_SPT,eq (energia teorica, bozza)"]) ok(!intest.includes(h), `colonna «${h}» tolta: ` + intest);
ok(intestazioniN60NonAmmesse(intest).length === 0, "intestazioni N60 non ammesse: " + intestazioniN60NonAmmesse(intest));
const celle = () => page.$$eval("#letture tbody td.n160e", (td) => td.map((x) => x.textContent));
const dettagli = () => page.$$eval("#letture tbody td.n160e", (td) => td.map((x) => x.title));
// dalla v0.4.2 la colonna Avviso contiene in coda anche gli avvisi di φ′, c_u ed E′: qui non si controllano
const senzaKM = (x) => x.split(" · ").filter((a) => !/^(φ′|c_u|E′)[: ]/.test(a)).join(" · ");
const avvisiCol = () => page.$$eval("#letture tbody td.avviso-n160e", (td) => td.map((x) => x.dataset.completo)).then((v) => v.map(senzaKM));
const evidenziate = () => page.$$eval("#letture tbody td.n160e", (td) => td.map((x) => x.classList.contains("cn-avviso")));
let C = await celle(), D = await dettagli(), A = await avvisiCol();
ok(JSON.stringify(C) === JSON.stringify(["25,7", "—", "21,4", "—", "15,1", "—", "9,6", "—", "—"]), "valori: " + JSON.stringify(C));
ok(JSON.stringify(await evidenziate()) === JSON.stringify([false, false, false, false, false, false, true, false, false]), "evidenza: " + JSON.stringify(await evidenziate()));
// dal 10/12/2026 la colonna Avviso riporta anche l'avviso di Dr (claude/soilsite-dr-specifica.md): a 4 kPa quello di σ′v0
ok(A[0] === "σ′v0 fuori da 49–245 kPa: estensione della correlazione (Skempton 1986, p. 446)" && A[2] === ""
  && A[6].includes("200 kPa"), "avviso di C_N nella colonna Avviso: " + JSON.stringify(A));
ok(A[1].startsWith("N60,E non calcolato: ") && A[1].includes("mancante"), "motivo da N60,E: " + A[1]);
ok(A[8].startsWith("C_N non calcolato: ") && A[8].includes("300 kPa"), "motivo da C_N: " + A[8]);
ok(D[0] === "N_SPT,eq 15,1 · N60,E 15,1 · C_N 1,700" && D[6] === "N_SPT,eq 15,1 · N60,E 15,1 · C_N 0,632", "dettaglio: " + JSON.stringify(D));
ok(D[1].startsWith("N_SPT,eq — · N60,E — · C_N "), "passaggi non calcolati con «—»: " + D[1]);

// dichiarazione unica al posto delle quattro separate
const d = await page.textContent("#bozze-dichiarazione");
ok(await page.isVisible("#bozze-dichiarazione") && d.startsWith("Valori stimati da correlazione, calcolabili con avvertenza.")
  && d.includes("Non usare questi valori come N60 o (N1)60 in una relazione geotecnica.")
  && d.includes("a N_SPT,eq è un'ipotesi di progetto; la validità delle correlazioni SPT per la punta conica non è generalmente provata (AGI 1977, §8.2.1)."), "dichiarazione unica: " + d);
ok((await page.textContent("#bozze-dichiarazione strong")) === "Valori stimati da correlazione, calcolabili con avvertenza.", "prima frase in grassetto");
for (const id of ["cn-dichiarazione", "nspteq-dichiarazione", "n60e-dichiarazione", "n160e-dichiarazione"]) ok(!(await page.$(`#${id}`)), `nessun #${id}`);

// senza E_R: «—» con il motivo di N60,E, mai 0
await page.evaluate(() => { const p = window.__soilsite.prova; p.strumento.E_R_percento = null; window.__soilsite.imposta(p); });
C = await celle(); A = await avvisiCol();
ok(C.every((x) => x === "—") && A.every((x) => x === "N60,E non calcolato: E_R non dichiarato"), "senza E_R: " + JSON.stringify([C, A]));
await page.evaluate(() => { const p = window.__soilsite.prova; p.strumento.E_R_percento = 60; window.__soilsite.imposta(p); });

if (process.env.SCREENSHOT) await page.locator("#s-letture").screenshot({ path: process.env.SCREENSHOT });

// mai salvato, niente in stampa
const salvato = await page.evaluate(() => JSON.stringify(window.__soilsite.prova));
ok(!/N1_60_E|\(N1\)60,E/.test(salvato), "(N1)60,E non salvato nella prova");
await page.uncheck("#stampa-parametri"); // v1.0.4: rapporto base (parametri inclusi per impostazione)
await page.evaluate(() => window.__soilsite.preparaStampa());
const st = await page.$eval("#stampa", (e) => { const c = e.cloneNode(true); c.querySelectorAll(".st-dichiarazioni, .st-differenze").forEach((x) => x.remove()); return c.textContent; });
await page.check("#stampa-parametri");
ok(!st.includes("(N1)60,E") && !st.includes("Skempton"), "(N1)60,E escluso dal rapporto base");

ok(errori.length === 0, "nessun errore in console: " + errori.join(" | "));
await browser.close(); server.close();
console.log("ok n160e nel browser:", n, "controlli");
