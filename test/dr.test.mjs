// Dr = √[(N1)60,E / 60] (bozza; specifica approvata il 10/12/2026, claude/soilsite-dr-specifica.md).
// Fonte: Skempton (1986), Géotechnique 36(3), p. 444 e p. 446: (N1)60/Dr² ≈ 60 per sabbie naturali NC; campo
// 0,35 < Dr < 0,85 e 0,5 < σ′v < 2,5 kg/cm² (49–245 kPa). Correlazione SPT estesa alla DP per analogia;
// (N1)60,E come ingresso è convenzione di modello. Casi numerici interni, dichiarati tali: controllano il codice.
import assert from "node:assert/strict";
import { drLetture, calcolaDr, A_DR } from "../moduli/dr.js";
import { n160eLetture } from "../moduli/n160e.js";
import { CATALOGO, calcolabile } from "../catalogo/catalogo.js";
import { colonneVisibili, colonnePrincipali } from "../modello/colonne.js";
import { nuovaProva, serializza, deserializza, righeCalcolate } from "../modello/prova.js";
import { datiStampa } from "../modello/stampa.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const pct = (x) => (100 * x).toFixed(1).replace(".", ",");
const L = (z, N, stato = "valida") => ({ z_m: z, N: stato === "valida" ? N : null, Nr: stato === "valida" ? 0 : null, stato });
// DPSH-B (β = 1,512), passo 0,20 m, E_R 60 %; γ = γsat = 20 kN/m³, falda non rilevata: σ′v0 = 20·z
const base = (letture) => {
  const p = nuovaProva();
  Object.assign(p.strumento, { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2,
    E_R_percento: 60, E_R_origine: "misurato", E_R_motivazione: "certificato di taratura n. 1" });
  p.strati = [{ id: "1", z_da_m: 0, z_a_m: 25, natura: "sabbia", gamma_kN_m3: 20, gamma_sat_kN_m3: 20, note: "" }];
  p.falda.non_rilevata = true;
  p.letture = letture ?? [L(0.2, 10), L(2.3, null, "mancante"), L(2.5, 10), L(4.8, null, "mancante"), L(5.0, 10),
    L(12.3, null, "mancante"), L(12.5, 10), L(17.3, null, "mancante"), L(17.5, 10)];
  return p;
};
const AV_DR = "Dr fuori da 0,35–0,85: estensione della correlazione (Skempton 1986, p. 446)";
const AV_SV = "σ′v0 fuori da 49–245 kPa: estensione della correlazione (Skempton 1986, p. 446)";
const AV_100 = "Dr > 100 %: oltre il limite fisico, estrapolazione oltre il campo di validità (Skempton 1986, p. 446)";
const AV_N0 = "N = 0: avanzamento senza colpi";

// 1. formula e valori base: σ′v0 = 4, 50, 100, 250, 350 kPa
ok(A_DR === 60, "A = 60 fisso");
let p = base();
let r = drLetture(p).righe;
const n1 = n160eLetture(p).righe;
ok(r.length === p.letture.length, "una riga per lettura");
for (const i of [0, 2, 4, 6]) ok(Math.abs(r[i].valore - Math.sqrt(n1[i].valore / 60)) <= 1e-15, `formula riga ${i}`);
ok(JSON.stringify([0, 2, 4, 6, 8].map((i) => r[i].valore === null ? "—" : pct(r[i].valore))) ===
  JSON.stringify(["65,5", "59,7", "50,2", "39,9", "—"]), "valori in %: " + [0, 2, 4, 6, 8].map((i) => r[i].valore));
// avvisi: 4 e 250 kPa fuori da 49–245 kPa; 50 e 100 kPa nessuno
ok(r[0].avviso === AV_SV && r[0].motivo === null, "σ′v0 = 4 kPa: " + r[0].avviso);
ok(r[2].avviso === null && r[4].avviso === null, "nessun avviso a 50 e 100 kPa");
ok(r[6].avviso === AV_SV, "σ′v0 = 250 kPa: fuori da 49–245 kPa");

// 2. senza valore: «—» con il motivo di (N1)60,E, mai 0
for (const i of [1, 3, 5, 7]) ok(r[i].valore === null && r[i].avviso === null
  && r[i].motivo === `(N1)60,E non calcolato: ${n1[i].motivo}`, `motivo riga ${i}: ` + r[i].motivo);
ok(r[8].valore === null && r[8].motivo.startsWith("(N1)60,E non calcolato: C_N non calcolato: ") && r[8].motivo.includes("300 kPa"), r[8].motivo);
p = base(); p.strumento.E_R_percento = null;
ok(drLetture(p).righe.every((x) => x.valore === null && x.motivo === "(N1)60,E non calcolato: N60,E non calcolato: E_R non dichiarato"), "senza E_R");
ok(drLetture(nuovaProva()).righe.length === 0, "prova vuota");

// 3. campo di Dr: avviso non bloccante, valore calcolato (σ′v0 = 100 kPa)
r = drLetture(base([L(4.8, null, "mancante"), L(5.0, 4)])).righe;
ok(r[1].valore < 0.35 && pct(r[1].valore) === "31,7" && r[1].avviso === AV_DR, "Dr < 0,35: " + JSON.stringify(r[1]));
r = drLetture(base([L(4.8, null, "mancante"), L(5.0, 33)])).righe;
ok(r[1].valore > 0.85 && r[1].valore <= 1 && pct(r[1].valore) === "91,2" && r[1].avviso === AV_DR, "0,85 < Dr ≤ 1: " + JSON.stringify(r[1]));
r = drLetture(base([L(4.8, null, "mancante"), L(5.0, 40)])).righe;
ok(r[1].valore > 1 && pct(r[1].valore) === "100,4" && r[1].avviso === AV_100, "Dr > 1: avviso del limite fisico: " + JSON.stringify(r[1]));
r = drLetture(base([L(0.2, 0)])).righe;
// v1.0.2 (audit 4, D1): con N = 0 nessun Dr, «—» con il motivo
ok(r[0].valore === null && r[0].avviso === null && r[0].motivo === "N = 0: correlazione non applicabile", "N = 0: Dr «—» con il motivo: " + JSON.stringify(r[0]));
ok(calcolaDr(60, 100).avviso === AV_DR && calcolaDr(60.1, 100).avviso === AV_100, "Dr = 1 generico, Dr > 1 limite fisico");
// strato coesivo/organico (riconosciNatura: limo, argilla, torba): avviso in coda, valore invariato
const AV_COE = "strato con componente coesiva o organica (argilla, limo o torba): C_N, (N1)60,E e Dr (Skempton 1986; Youd, Idriss et al. 2001, da Liao & Whitman 1986) valgono solo per sabbie";
const conNatura = (natura) => { const q = base([L(4.8, null, "mancante"), L(5.0, 10)]); q.strati[0].natura = natura; return drLetture(q).righe[1]; };
const sab = conNatura("sabbia");
for (const nat of ["sabbia limosa", "Argilla", "torba", "limo argilloso"]) {
  const x = conNatura(nat);
  ok(x.valore === sab.valore && x.avviso === AV_COE, `«${nat}»: ` + JSON.stringify(x));
}
for (const nat of ["sabbia", "ghiaia sabbiosa", ""]) ok(conNatura(nat).avviso === null, `«${nat}» senza avviso`);
p = base([L(0.2, 1)]); p.strati[0].natura = "argilla";
ok(drLetture(p).righe[0].avviso === AV_DR + " · " + AV_SV + " · " + AV_COE, "ordine degli avvisi con strato coesivo: " + drLetture(p).righe[0].avviso);
ok(!String(drLetture(base([L(0.2, 1)])).righe[0].avviso).includes(AV_N0), "N ≠ 0: nessun avviso N = 0");
p = base([L(4.8, null, "mancante"), L(5.0, 10)]);
p.strati = [{ ...p.strati[0], z_a_m: 4.9 }, { ...p.strati[0], id: "2", z_da_m: 4.9, natura: "argilla" }];
ok(drLetture(p).righe[1].avviso === null, "lettura a cavallo senza scelta: nessun avviso");
p.letture[1].assegnazione = "2";
ok(drLetture(p).righe[1].avviso === AV_COE, "lettura a cavallo con scelta dello strato argilloso");
// funzione pura: limiti inclusi
ok(calcolaDr(0.35 ** 2 * 60, 100).avviso === null && calcolaDr(0.85 ** 2 * 60, 100).avviso === null, "limiti di Dr inclusi");
ok(calcolaDr(15, 49).avviso === null && calcolaDr(15, 245).avviso === null, "limiti di σ′v0 inclusi");
ok(calcolaDr(15, 48.9).avviso === AV_SV && calcolaDr(15, 245.1).avviso === AV_SV, "σ′v0 appena fuori");

// 4. catalogo e colonne
const v = CATALOGO.I_D;
ok(v.stato_fonte === "calcolabile_con_avvertenza" && calcolabile("I_D") && v.unita === "%", "I_D calcolabile con avvertenza, in %");
ok(v.parametro === "Densità relativa Dr da (N1)60,E (Skempton 1986)", v.parametro);
ok(v.fonte === "Skempton 1986, Géotechnique 36(3), p. 444 e p. 446", v.fonte);
ok(v.inclusione_documenti_ufficiali === "si" && v.derivazioni_automatiche === "nessuna" && v.avvertenza_obbligatoria === "si"
  && v.visibilita === "interfaccia_test_e_rapporto", "proprietà della bozza");
for (const id of ["N60", "N1_60"]) ok(!calcolabile(id), `${id} disabilitata`); // M calcolabile in bozza dalla v1.0
p = base();
const pr = colonnePrincipali(p).map((c) => c.id);
ok(pr.indexOf("I_D") === pr.indexOf("N1_60_E") + 1, "Dr dopo (N1)60,E: " + pr);
ok(colonneVisibili(p).find((c) => c.id === "I_D").etichetta === "Dr (%)", "etichetta");
const rc = righeCalcolate(p);
ok(Math.abs(rc[0].I_D - drLetture(p).righe[0].valore) <= 1e-15 && rc[1].I_D === null, "righe calcolate");

// 5. mai salvato, niente in stampa, nessun campo nuovo
const txt = serializza(p);
ok(!/I_D|"Dr|Densità relativa/.test(txt), "Dr nel file");
assert.deepEqual(deserializza(txt), p);
ok(Object.keys(nuovaProva().strumento).every((k) => !/dr|I_D|A_DR/i.test(k)), "nessun campo nuovo");
p.cantiere = "Esempio"; p.id = "DP1";
const testoBase = (d) => JSON.stringify({ ...d, sezioni: d.sezioni.filter((s) => !s.differenze).map(({ dichiarazioni, ...s }) => s) }); // v1.0.4: rapporto base, senza parametri, differenze e dichiarazioni di R_pd e β
const t = testoBase(datiStampa(p, { dataStampa: "10/12/2026", parametri: false }));
for (const parola of ["Dr", "I_D", "Densità relativa", "Skempton"]) ok(!t.includes(parola), `«${parola}» nella stampa`);

console.log("ok dr:", n, "controlli");
