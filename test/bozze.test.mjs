// Dichiarazione unica e vista principale delle voci in bozza (v0.4, prima PR; specifica approvata il 10/12/2026,
// claude/soilsite-v04-vista-bozze-specifica.md). Nessuna formula cambia: contratto di presentazione.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DICHIARAZIONE_BOZZE, vistaN160e } from "../moduli/bozze.js";
import { colonneVisibili, colonnePrincipali } from "../modello/colonne.js";
import { nuovaProva } from "../modello/prova.js";
import * as cn from "../moduli/cn.js";
import * as n60e from "../moduli/n60e.js";
import { n60eLetture } from "../moduli/n60e.js";
import * as n160e from "../moduli/n160e.js";
import * as nspteq from "../moduli/nspteq.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// 1. Testo esatto della dichiarazione unica (testo di Fabio; «incluse» per accordo grammaticale);
//    frase su Dr aggiunta prima dell'ultima (specifica approvata il 10/12/2026, claude/soilsite-dr-specifica.md, §5);
//    φ′, c_u ed E′ nella prima frase e nelle frasi prima dell'ultima (claude/soilsite-v042-km1990-specifica.md, §3)
ok(DICHIARAZIONE_BOZZE ===
  "Valori stimati da correlazione, calcolabili con avvertenza. " + // v1.0.4 (scheda approvata il 16/12/2026)
  "N_SPT,eq, N60,E, (N1)60,E, Dr, φ′, c_u, E′ e M derivano da una prova DP convertita in SPT e non sono valori misurati. " +
  "N_SPT,eq applica il β di Pasqualini (1983, Tav. 11.2, p. 82) con la SPT di riferimento AGI 1977 e la convenzione C1 sulle masse (stessa forma della EN ISO 22476-2, Allegato E, eq. E.3). " +
  "N60,E applica la sola correzione energetica di Skempton (1986), eq. (8). " +
  "(N1)60,E applica la normalizzazione di Youd, Idriss et al. (2001), eq. (9), con C_N ≤ 1,7. " +
  "Non sono incluse correzioni per lunghezza delle aste, campionatore e diametro del foro. " +
  "L'applicazione dell'E_R del penetrometro DP a N_SPT,eq è un'ipotesi di progetto; la validità delle correlazioni SPT per la punta conica non è generalmente provata (AGI 1977, §8.2.1). " +
  "Dr deriva da (N1)60,E con la relazione di Skempton (1986), (N1)60/Dr² = 60, correlazione media per sabbie naturali normalmente consolidate; fuori da 0,35–0,85 di Dr e da 49–245 kPa di σ′v0 il valore è un'estensione. " +
  "φ′, c_u, E′ e M derivano da N60,E con le correlazioni di Kulhawy & Mayne (1990), EPRI EL-6800, con pa = 101,3 kPa (p. 1-7); N60,E al posto di N per φ′, c_u e M è una convenzione di modello. " +
  "φ′ = tan⁻¹[N60,E / (12,2 + 20,3·σ′v0/pa)]^0,34 (eq. 4-11, p. 4-14), per terreni granulari, da non usare sotto 1–2 m di profondità. " +
  "c_u = 0,06·pa·N60,E (eq. 4-59, p. 4-53), per terreni coesivi; le correlazioni tra c_u e N sono deboli. " +
  "E′ = k·pa·N60,E con k = 5 per sabbie con fini, 10 per sabbie pulite NC e 15 per sabbie pulite OC, scelto per strato (eq. 5-26a–c, pp. 5-17 e 5-18), stima di primo ordine. " +
  "M = f·pa·N60,E (eq. 6-13, p. 6-8) per terreni coesivi, con f dalla Fig. 6-9 (p. 6-9) in funzione dell'indice di plasticità PI dello strato: valori letti dalla Fig. 6-9, precisione ±0,05 (±0,1 vicino a PI 15), interpolati linearmente solo tra PI 15 e 65, senza estrapolazione; correlazione poco robusta, da usare con cautela. " +
  "Con N = 0 Dr, φ′, c_u, E′ e M non sono calcolati (correlazione non applicabile). " +
  "L'attrito laterale sulle aste non è misurato né corretto: le correlazioni presuppongono che sia trascurabile (EN ISO 22476-2:2005, §6). " +
  "Non usare questi valori come N60 o (N1)60 in una relazione geotecnica.", "testo della dichiarazione unica (M dalla v1.0)");
// le quattro dichiarazioni separate non esistono più
ok(!("DICHIARAZIONE_CN" in cn) && !("DICHIARAZIONE_N60E" in n60e) && !("DICHIARAZIONE_N160E" in n160e)
  && !("DICITURA_NSPT_EQ" in nspteq) && !("RIFERIMENTI_NSPT_EQ" in nspteq), "vecchie dichiarazioni rimosse");
const html = readFileSync("index.html", "utf8");
ok(html.includes('id="bozze-dichiarazione"'), "index.html: paragrafo della dichiarazione unica");
for (const id of ["cn-dichiarazione", "nspteq-dichiarazione", "n60e-dichiarazione", "n160e-dichiarazione"])
  ok(!html.includes(`id="${id}"`), `index.html senza #${id}`);

// 2. Prova di esempio: DPSH-B (β = 1,512), E_R 60 % (N60,E = 15,12), γ = 20 kN/m³, falda non rilevata
const L = (z, N, stato = "valida") => ({ z_m: z, N: stato === "valida" ? N : null, Nr: stato === "valida" ? 0 : null, stato });
const p = nuovaProva();
Object.assign(p.strumento, { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2,
  E_R_percento: 60, E_R_origine: "misurato", E_R_motivazione: "certificato di taratura n. 1" });
p.strati = [{ id: "1", z_da_m: 0, z_a_m: 25, natura: "sabbia", gamma_kN_m3: 20, gamma_sat_kN_m3: 20, note: "" }];
p.falda.non_rilevata = true;
p.letture = [L(0.2, 10), L(2.3, null, "mancante"), L(2.5, 10), L(12.3, null, "mancante"), L(12.5, 10),
  L(17.3, null, "mancante"), L(17.5, 10)];

// 3. Colonne: le tre voci restano calcolabili, ma non sono nella vista principale
const vis = colonneVisibili(p).map((c) => c.id), pr = colonnePrincipali(p).map((c) => c.id);
for (const id of ["C_N", "N_SPT_eq", "N60_E", "N1_60_E", "sigma_v0_eff"]) ok(vis.includes(id), `${id} calcolabile`);
for (const id of ["C_N", "N_SPT_eq", "N60_E"]) ok(!pr.includes(id), `${id} fuori dalla vista principale`);
ok(pr.includes("sigma_v0_eff") && pr.includes("N1_60_E") && pr.includes("R_pd"), "vista principale: σ′v0, (N1)60,E, R_pd");
ok(pr.includes("I_D") && pr.indexOf("I_D") === pr.indexOf("N1_60_E") + 1, "vista principale: Dr dopo (N1)60,E");

// 4. Righe della vista: valore, avviso (motivo o avviso di C_N), dettaglio con i passaggi
const r = vistaN160e(p).righe;
ok(r.length === 7, "una riga per lettura");
const AV_SV = "σ′v0 fuori da 49–245 kPa: estensione della correlazione (Skempton 1986, p. 446)";
ok(Math.abs(r[0].valore - 1.7 * n60eLetture(p).righe[0].valore) < 1e-12 && !r[0].avvisoCN, "σ′v0 = 4 kPa: C_N = 1,7");
ok(Math.abs(r[0].dr - Math.sqrt(r[0].valore / 60)) <= 1e-15 && r[0].avviso === AV_SV, "σ′v0 = 4 kPa: Dr con avviso di σ′v0: " + r[0].avviso);
ok(r[2].dr !== null && r[2].avviso === "", "σ′v0 = 50 kPa: Dr senza avviso");
ok(r[0].dettaglio === "N_SPT,eq 15,1 · N60,E 15,1 · C_N 1,700", "dettaglio: " + r[0].dettaglio);
ok(r[1].valore === null && r[1].dr === null && r[1].avviso.startsWith("N60,E non calcolato: ") && r[1].avviso.includes("mancante"), "motivo: " + r[1].avviso);
ok(r[1].dettaglio.startsWith("N_SPT,eq — · N60,E — · C_N "), "passaggi non calcolati con «—»: " + r[1].dettaglio);
ok(r[4].valore !== null && r[4].avvisoCN && r[4].avviso.startsWith("σ′v0 > 200 kPa") && r[4].avviso.endsWith(" · " + AV_SV), "σ′v0 = 250 kPa: avviso di C_N e di σ′v0");
ok(r[6].dr === null, "σ′v0 = 350 kPa: nessun Dr");
// Dr e C_N insieme: σ′v0 = 260 kPa (z = 13 m) → avviso di C_N · avviso di σ′v0
const q = structuredClone(p); q.letture = [L(12.8, null, "mancante"), L(13.0, 10)];
const rq = vistaN160e(q).righe[1];
ok(rq.avviso === rq.avviso.split(" · ")[0] + " · " + AV_SV && rq.avviso.startsWith("σ′v0 > 200 kPa"), "due avvisi: " + rq.avviso);
ok(r[6].valore === null && r[6].avviso.startsWith("C_N non calcolato: ") && r[6].avviso.includes("300 kPa")
  && r[6].dettaglio.endsWith("C_N —"), "σ′v0 = 350 kPa: nessun valore");
ok(vistaN160e(nuovaProva()).righe.length === 0, "prova vuota");

// 5. README e CHANGELOG: la Tab. 7 non è un impegno della v0.4, solo con dati SPT reali
const rd = readFileSync("METODI.md", "utf8"), // dettaglio tecnico spostato dal README il 13/12/2026
  ch = readFileSync("CHANGELOG.md", "utf8");
ok(!/v0\.4, insieme alle correzioni della Tab\. 7/.test(rd) && /Tab\. 7[^\n]*dati SPT reali/.test(rd), "METODI: Tab. 7 solo con dati SPT reali");
ok(!/Rinviati alla v0\.4\*\*: correzioni della Tab\. 7/.test(ch) && /Tab\. 7[^\n]*dati SPT reali/.test(ch), "CHANGELOG: Tab. 7 solo con dati SPT reali");

console.log("ok bozze:", n, "controlli");
