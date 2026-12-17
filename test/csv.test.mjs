// Esportazione CSV (v1.0.4, scheda approvata il 16/12/2026, voce 4): formato per Excel in italiano e coerenza con i moduli di calcolo.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { csvLetture, csvStrati, nomeCsv, cella, dec, BOM, INTESTAZIONE_LETTURE_DP, INTESTAZIONE_STRATI } from "../modello/csv.js";
import { VERSIONE_APP } from "../modello/stampa.js";
import { rpdLetture } from "../moduli/rpd.js";
import { calcolaBeta } from "../moduli/beta.js";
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
ok(cella("=sabbia") === "'=sabbia" && cella("+x") === "'+x" && cella("@a;b") === `"'@a;b"` && cella("-1,2") === "-1,2", "testi che Excel leggerebbe come formule (M1)");

// 2. Prova DP di riferimento (P2): struttura, righe e valori
const p = JSON.parse(readFileSync("test/dati/p2-ricostruzione.json", "utf8"));
const L = csvLetture(p), RL = righe(L);
ok(!L.startsWith(BOM), "il BOM si aggiunge solo allo scaricamento");
ok(RL[0] === `GeoHub-SoilSite ${VERSIONE_APP} – prova P2 – letture DP – valori stimati con avvertenza, vedi rapporto` && RL[1] === "", "prima riga e riga vuota");
// v1.1: blocco dello strumento tra la prima riga e la tabella
const H = RL.findIndex((r) => r.startsWith("z (m);"));
ok(JSON.stringify(leggi(RL[2])) === JSON.stringify(["Dato", "Valore", "Unità"]) && RL[H - 1] === "", "blocco dello strumento");
for (const [nome, v] of [["Massa del maglio", "63,5"], ["Altezza di caduta", "0,5"], ["Area della punta", "0,0016"], ["E_R", "80"]])
  ok(RL.slice(3, H).some((r) => leggi(r)[0] === nome && leggi(r)[1] === v), `strumento: ${nome}`);
ok(RL.slice(3, H).some((r) => r.includes("63,5 kg") && r.includes("0,76 m") && r.includes("Ø 51 mm")), "SPT di riferimento nel blocco");
ok(JSON.stringify(leggi(RL[H])) === JSON.stringify(INTESTAZIONE_LETTURE_DP), "intestazione con le unità");
ok(RL.length === H + 1 + p.letture.length + 1 && RL.at(-1) === "", "una riga per lettura, CRLF finale");
ok(!L.includes("—") && !/\d\.\d/.test(RL.slice(H + 1).map((r) => leggi(r).slice(0, -1).join(";")).join("\n")), "nessun «—», nessun punto decimale nei numeri");
const col = (nome) => INTESTAZIONE_LETTURE_DP.indexOf(nome);
const RP = rpdLetture(p).righe, NS = nsptEqLetture(p).righe, D = drLetture(p).righe;
p.letture.forEach((r, i) => {
  const c = leggi(RL[H + 1 + i]);
  const x = RP[i], si = x.codice === "calcolata";
  ok(c[col("β")] === (r.stato === "valida" ? calcolaBeta(p.strumento).beta.toFixed(4).replace(".", ",") : ""), `β riga ${i}`);
  ok(c[col("n aste")] === (si ? String(x.n_aste) : "") && c[col("m′ (kg)")] === (si ? dec(x.mPrime, 2) : "") && c[col("e (mm)")] === (si ? dec(x.e * 1000, 2) : ""), `n, m′, e riga ${i}`);
  ok(c.length === INTESTAZIONE_LETTURE_DP.length, `colonne alla riga ${i}`);
  ok(c[col("R_pd (MPa)")] === (RP[i].codice === "calcolata" ? (RP[i].qd / 1e6).toFixed(2).replace(".", ",") : ""), `R_pd riga ${i}`);
  ok(c[col("N_SPT,eq")] === dec(NS[i].valore, 1), `N_SPT,eq riga ${i}`);
  ok(c[col("Dr (%)")] === dec(D[i].valore === null ? null : 100 * D[i].valore, 1), `Dr riga ${i}`);
  if (r.stato !== "valida") ok(c[col("C_N")] === "" && c[col("Motivo/Avvisi")] === "", `riga non valida senza derivate (${i})`);
});
{ const z = structuredClone(p); const k = z.letture.findIndex((r) => r.stato === "valida"); z.letture[k].N = 0;
  const m = leggi(righe(csvLetture(z))[H + 1 + k]).at(-1);
  for (const g of ["R_pd:", "Dr:", "φ′:", "c_u:", "E′:"]) ok(m.includes(g), `N = 0: motivo di «${g}» nella colonna Motivo/Avvisi (C3): ` + m); }
{ const rv = structuredClone(p); rv.strumento.rivestimento_usato = true; rv.strumento.H_rivestimento_m = 0.5; rv.letture.forEach((r) => { if (r.stato === "valida") r.Nr = 2; });
  const t = righe(csvLetture(rv)).map(leggi);
  ok(t[H][2] === "Np (colpi punta)" && t[H][3] === "Nr (colpi rivestimento)" && t[H].length === INTESTAZIONE_LETTURE_DP.length + 1 && t[H + 2][3] === "2", "rivestimento: Np e Nr (M2)"); }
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
  ok(blocco[0][4] === "N (colpi)" && blocco[0][7] === dec(s.media, 1) && blocco[0][11] === dec(s.mediana, 1) && blocco[0][5] === String(s.n) && blocco[0][6] === String(s.n), `N strato ${s.id}`);
  ok(blocco[1][4] === "R_pd (MPa)" && blocco[1][7] === dec(rs[k].media, 2) && blocco[1][5] === String(rs[k].n) && blocco[1][6] === String(s.n), `R_pd strato ${s.id}: validi e letture (C1)`);
  sp.parametri.forEach((par, j) => { const v = sp.strati[k].voci[par.id], r = blocco[2 + j];
    ok(r[4] === par.etichetta && r[7] === dec(v.media, 1) && r[12] === dec(v.aggrega, 1) && r[13] === dec(v.differenza, 1) && r[5] === String(v.n_validi) && r[6] === String(v.n_letture), `${par.id} strato ${s.id}`); });
  ok(blocco.every((r) => /^\d+$/.test(r[5]) && /^\d+$/.test(r[6])), "validi e letture numerici, senza «/» (C1)");
});

// 4. CPTM: unità dichiarata, R_f e statistiche nell'unità dell'utente
const c = nuovaProvaCptm(); c.id = "CPT1"; c.strumento.unita = "kg/cm2"; c.strumento.passo_m = 0.2;
c.strati = [{ id: "1", z_da_m: 0, z_a_m: 1, natura: "limo", gamma_kN_m3: 19, gamma_sat_kN_m3: 20 }];
c.letture = [{ z_m: 0.2, qc: null, fs: null, stato: "preforo" }, { z_m: 0.4, qc: 50, fs: 2.5, stato: "valida" }, { z_m: 0.6, qc: 60, fs: null, stato: "valida" }];
const tutte = righe(csvLetture(c)).map(leggi), LC = [0, 0, ...tutte.slice(tutte.findIndex((r) => r[0] === "z (m)"))];
ok(tutte.some((r) => r[0] === "Unità di q_c e f_s" && r[1] === "kg/cm²"), "CPTM: blocco dello strumento");
ok(LC[2][2] === "q_c (kg/cm²)" && LC[2][4] === "R_f (%)", "intestazione CPTM con unità");
ok(LC[4][2] === "50" && LC[4][3] === "2,5" && LC[4][4] === dec(righeCptm(c)[1].rf, 1) && LC[4][4] === "5,0", "valori come inseriti, R_f 5,0 %");
ok(LC[5][3] === "" && LC[5][4] === "" && /f_s/.test(LC[5].at(-1)), "f_s mancante: celle vuote e motivo");
const SC = righe(csvStrati(c)).map(leggi);
// B1 dell'audit: statistiche CPTM in kPa (1 decimale) e R_f con 2 decimali, come interfaccia e rapporto, qualunque sia l'unità
ok(SC[3][4] === "q_c (kPa)" && SC[3][7] === dec(55 * 98.0665, 1) && SC[3][5] === "2" && SC[3][6] === "2", "q_c per strato in kPa: " + SC[3]);
ok(SC[4][4] === "f_s (kPa)" && SC[4][7] === dec(2.5 * 98.0665, 1) && SC[4][5] === "1" && SC[4][6] === "2", "f_s per strato in kPa, mancante esclusa ma contata tra le letture");
ok(SC[5][4] === "R_f (%)" && SC[5][7] === "5,00", "R_f con 2 decimali");
const mp = structuredClone(c); mp.strumento.unita = "MPa"; mp.letture[1].qc = 5; mp.letture[1].fs = 0.045; mp.letture[2].qc = 6; mp.letture[2].fs = 0.038;
const SM = righe(csvStrati(mp)).map(leggi);
ok(SM[4][7] === "41,5" && SM[4][9] === "38,0", "MPa: f_s 0,045 e 0,038 MPa → media 41,5 kPa, mai «0,0» (B1)");

console.log(`ok csv (${n} controlli)`);
