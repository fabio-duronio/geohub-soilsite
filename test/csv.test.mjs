// Esportazione CSV (v1.0.4, scheda approvata il 16/12/2026, voce 4): formato per Excel in italiano e coerenza con i moduli di calcolo.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { csvLetture, csvStrati, nomeCsv, cella, dec, BOM, INTESTAZIONE_LETTURE_DP, INTESTAZIONE_STRATI } from "../modello/csv.js";
import { VERSIONE_APP } from "../modello/stampa.js";
import { rpdLetture } from "../moduli/rpd.js";
import { nsptEqLetture } from "../moduli/nspteq.js";
import { drLetture } from "../moduli/dr.js";
import { statisticheRpdStrati, statisticheStrati } from "../modello/statistiche.js";
import { sintesiParametri } from "../modello/sintesi.js";
import { nuovaProvaCptm, righeCptm } from "../modello/cptm.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const righe = (t) => t.split("\r\n");
// lettore CSV minimo (separatore «;», virgolette doppie) per i controlli
const leggi = (r) => { const out = []; let c = "", q = false; for (let i = 0; i < r.length; i++) { const ch = r[i];
  if (q) { if (ch === '"' && r[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; }
  else if (ch === '"') q = true; else if (ch === ";") { out.push(c); c = ""; } else c += ch; } out.push(c); return out; };

// 1. Funzioni di formato
ok(BOM === "\uFEFF", "BOM UTF-8");
ok(dec(1.25, 1) === "1,3" || dec(1.25, 1) === "1,2", "virgola decimale"); ok(dec(3.14159, 2) === "3,14" && dec(null, 1) === "" && dec(NaN, 1) === "", "decimali e vuoti");
ok(dec(-0.01, 1) === "0,0", "niente «−0,0»");
ok(cella("a;b") === '"a;b"' && cella('x "y"') === '"x ""y"""' && cella("semplice") === "semplice", "virgolette solo se servono");

// 2. Prova DP di riferimento (P2): struttura, righe e valori
const p = JSON.parse(readFileSync("test/dati/p2-ricostruzione.json", "utf8"));
const L = csvLetture(p), RL = righe(L);
ok(!L.startsWith(BOM), "il BOM si aggiunge solo allo scaricamento");
ok(RL[0] === `GeoHub-SoilSite ${VERSIONE_APP} – prova P2 – letture DP – valori stimati con avvertenza, vedi rapporto` && RL[1] === "", "prima riga e riga vuota");
ok(JSON.stringify(leggi(RL[2])) === JSON.stringify(INTESTAZIONE_LETTURE_DP), "intestazione con le unità");
ok(RL.length === 3 + p.letture.length + 1 && RL.at(-1) === "", "una riga per lettura, CRLF finale");
ok(!L.includes("—") && !/\d\.\d/.test(RL.slice(3).map((r) => leggi(r).slice(0, -1).join(";")).join("\n")), "nessun «—», nessun punto decimale nei numeri");
const col = (nome) => INTESTAZIONE_LETTURE_DP.indexOf(nome);
const RP = rpdLetture(p).righe, NS = nsptEqLetture(p).righe, D = drLetture(p).righe;
p.letture.forEach((r, i) => {
  const c = leggi(RL[3 + i]);
  ok(c.length === INTESTAZIONE_LETTURE_DP.length, `colonne alla riga ${i}`);
  ok(c[col("R_pd (MPa)")] === (RP[i].codice === "calcolata" ? (RP[i].qd / 1e6).toFixed(2).replace(".", ",") : ""), `R_pd riga ${i}`);
  ok(c[col("N_SPT,eq")] === dec(NS[i].valore, 1), `N_SPT,eq riga ${i}`);
  ok(c[col("Dr (%)")] === dec(D[i].valore === null ? null : 100 * D[i].valore, 1), `Dr riga ${i}`);
  if (r.stato !== "valida") ok(c[col("C_N")] === "" && c[col("Motivo/Avvisi")] === "", `riga non valida senza derivate (${i})`);
});
ok(nomeCsv(p, "letture") === `P2_letture_SoilSite-${VERSIONE_APP}.csv` && nomeCsv({ id: "DP 1/a" }, "strati") === `DP_1_a_strati_SoilSite-${VERSIONE_APP}.csv`, "nome del file");

// 3. CSV strati: N, R_pd e parametri con i due percorsi, raggruppati per strato
const S = csvStrati(p), RS = righe(S);
ok(JSON.stringify(leggi(RS[2])) === JSON.stringify(INTESTAZIONE_STRATI), "intestazione strati");
const corpo = RS.slice(3, -1).map(leggi);
const st = statisticheStrati(p).strati, rs = statisticheRpdStrati(p).strati, sp = sintesiParametri(p);
ok(corpo.length === st.length * (2 + sp.parametri.length), "per strato: N, R_pd e 5 parametri");
st.forEach((s, k) => {
  const blocco = corpo.slice(k * 7, k * 7 + 7);
  ok(blocco.every((r) => r[0] === s.id), `strato ${s.id} raggruppato`);
  ok(blocco[0][4] === "N (colpi)" && blocco[0][6] === dec(s.media, 1) && blocco[0][10] === dec(s.mediana, 1), `N strato ${s.id}`);
  ok(blocco[1][4] === "R_pd (MPa)" && blocco[1][6] === dec(rs[k].media, 2), `R_pd strato ${s.id}`);
  sp.parametri.forEach((par, j) => { const v = sp.strati[k].voci[par.id], r = blocco[2 + j];
    ok(r[4] === par.etichetta && r[6] === dec(v.media, 1) && r[11] === dec(v.aggrega, 1) && r[12] === dec(v.differenza, 1) && r[5] === `${v.n_validi}/${v.n_letture}`, `${par.id} strato ${s.id}`); });
});

// 4. CPTM: unità dichiarata, R_f e statistiche nell'unità dell'utente
const c = nuovaProvaCptm(); c.id = "CPT1"; c.strumento.unita = "kg/cm2"; c.strumento.passo_m = 0.2;
c.strati = [{ id: "1", z_da_m: 0, z_a_m: 1, natura: "limo", gamma_kN_m3: 19, gamma_sat_kN_m3: 20 }];
c.letture = [{ z_m: 0.2, qc: null, fs: null, stato: "preforo" }, { z_m: 0.4, qc: 50, fs: 2.5, stato: "valida" }, { z_m: 0.6, qc: 60, fs: null, stato: "valida" }];
const LC = righe(csvLetture(c)).map(leggi);
ok(LC[2][2] === "q_c (kg/cm²)" && LC[2][4] === "R_f (%)", "intestazione CPTM con unità");
ok(LC[4][2] === "50" && LC[4][3] === "2,5" && LC[4][4] === dec(righeCptm(c)[1].rf, 1) && LC[4][4] === "5,0", "valori come inseriti, R_f 5,0 %");
ok(LC[5][3] === "" && LC[5][4] === "" && /f_s/.test(LC[5].at(-1)), "f_s mancante: celle vuote e motivo");
const SC = righe(csvStrati(c)).map(leggi);
ok(SC[3][4] === "q_c (kg/cm²)" && SC[3][6] === "55,0" && SC[3][5] === "2/2" && SC[4][6] === "2,5" && SC[4][5] === "1/1", "statistiche CPTM nell'unità dichiarata, f_s mancante esclusa");

console.log(`ok csv (${n} controlli)`);
