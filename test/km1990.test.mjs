// φ′, c_u ed E′ da N60,E (bozza; specifica approvata il 10/12/2026, claude/soilsite-v042-km1990-specifica.md).
// Fonte: Kulhawy & Mayne (1990), EPRI EL-6800: pa = 101,3 kPa (p. 1-7); φ′ eq. 4-11, p. 4-14; c_u eq. 4-59, p. 4-53;
// E′ eq. 5-26a–c, pp. 5-17 e 5-18. Correlazioni SPT estese alla DP per analogia; N60,E come ingresso per convenzione di
// modello (φ′, c_u) o prescritto dalla fonte (E′, N60). Casi numerici interni, dichiarati tali: controllano il codice.
import assert from "node:assert/strict";
import { PA_KM, K_E, CASI_E, calcolaPhi, calcolaCu, calcolaE, phiLetture, cuLetture, eLetture, mLetture } from "../moduli/km1990.js";
import { n60eLetture } from "../moduli/n60e.js";
import { CATALOGO, calcolabile } from "../catalogo/catalogo.js";
import { colonneVisibili, colonnePrincipali } from "../modello/colonne.js";
import { nuovaProva, serializza, deserializza, righeCalcolate, valida } from "../modello/prova.js";
import { datiStampa } from "../modello/stampa.js";
import { vistaN160e } from "../moduli/bozze.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const v1 = (x) => x.toFixed(1).replace(".", ",");
const L = (z, N, stato = "valida") => ({ z_m: z, N: stato === "valida" ? N : null, Nr: stato === "valida" ? 0 : null, stato });
// DPSH-B (β = 1,512), passo 0,20 m, E_R 60 % (N = 10 → N60,E = 15,12); γ = γsat = 20 kN/m³, falda non rilevata: σ′v0 = 20·z
const base = (letture, natura = "sabbia", caso_E = "pulite_NC") => {
  const p = nuovaProva();
  Object.assign(p.strumento, { m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2,
    E_R_percento: 60, E_R_origine: "misurato", E_R_motivazione: "certificato di taratura n. 1" });
  p.strati = [{ id: "1", z_da_m: 0, z_a_m: 25, natura, gamma_kN_m3: 20, gamma_sat_kN_m3: 20, note: "", caso_E }];
  p.falda.non_rilevata = true;
  p.letture = letture ?? [L(0.2, 10), L(2.3, null, "mancante"), L(2.5, 10), L(4.8, null, "mancante"), L(5.0, 10),
    L(12.8, null, "mancante"), L(13.0, 10), L(17.3, null, "mancante"), L(17.5, 10)];
  return p;
};
const AV_Z = "φ′: z < 2 m, correlazione da non usare a profondità molto basse (Kulhawy & Mayne 1990, p. 4-14)";
const AV_PHI_COE = "φ′: strato con componente coesiva o organica (argilla, limo o torba); l'eq. 4-11 è per terreni granulari (Kulhawy & Mayne 1990, p. 4-13)";
const AV_CU_GRA = "c_u: strato senza limo, argilla o torba; l'eq. 4-59 è per terreni coesivi (Kulhawy & Mayne 1990, p. 4-53)";
const AV_E_SAB = "E′: strato senza sabbia; l'eq. 5-26 è per sabbie (Kulhawy & Mayne 1990, p. 5-17)";
const AV_N0 = "N = 0: avanzamento senza colpi";

// 1. costanti e funzioni pure
ok(PA_KM === 101.3, "pa = 101,3 kPa");
ok(JSON.stringify(CASI_E) === JSON.stringify(["con_fini", "pulite_NC", "pulite_OC"]), "casi di E′");
ok(K_E.con_fini === 5 && K_E.pulite_NC === 10 && K_E.pulite_OC === 15, "k = 5, 10, 15");
ok(Math.abs(calcolaPhi(10, PA_KM) - Math.atan((10 / 32.5) ** 0.34) * 180 / Math.PI) < 1e-12, "φ′ con σ′v0 = pa");
ok(calcolaPhi(0, 50) === 0, "φ′ con N = 0");
ok(Math.abs(calcolaCu(10) - 60.78) < 1e-9, "c_u = 0,06 · 101,3 · 10 = 60,78 kPa");
ok(Math.abs(calcolaE(10, "pulite_OC") - 15.195) < 1e-9 && Math.abs(calcolaE(10, "con_fini") - 5.065) < 1e-9, "E′ in MPa");

// 2. valori per lettura (σ′v0 = 4, 50, 100, 260, 350 kPa; N60,E = 15,12)
let p = base();
const n60 = n60eLetture(p).righe;
let phi = phiLetture(p).righe, cu = cuLetture(p).righe, e = eLetture(p).righe;
ok(phi.length === p.letture.length && cu.length === p.letture.length && e.length === p.letture.length, "una riga per lettura");
ok(JSON.stringify([0, 2, 4, 6, 8].map((i) => v1(phi[i].valore))) === JSON.stringify(["46,5", "41,3", "37,7", "31,4", "29,3"]),
  "φ′: " + [0, 2, 4, 6, 8].map((i) => phi[i].valore));
ok(Math.abs(phi[4].valore - Math.atan((n60[4].valore / (12.2 + 20.3 * 100 / 101.3)) ** 0.34) * 180 / Math.PI) < 1e-12, "formula φ′");
ok([0, 2, 4, 6, 8].every((i) => v1(cu[i].valore) === "91,9"), "c_u = 91,9 kPa");
ok([0, 2, 4, 6, 8].every((i) => v1(e[i].valore) === "15,3"), "E′ (pulite NC) = 15,3 MPa");
for (const [caso, atteso] of [["con_fini", "7,7"], ["pulite_OC", "23,0"]])
  ok(v1(eLetture(base(undefined, "sabbia", caso)).righe[4].valore) === atteso, `E′ ${caso}`);

// 3. avvisi non bloccanti
ok(phi[0].avviso === AV_Z && phi[2].avviso === null, "φ′: z < 2 m: " + phi[0].avviso);
ok(cu[2].avviso === AV_CU_GRA && e[2].avviso === null, "sabbia: avviso su c_u, nessuno su E′");
const conNatura = (nat) => { const q = base([L(4.8, null, "mancante"), L(5.0, 10)], nat); return [phiLetture(q).righe[1], cuLetture(q).righe[1], eLetture(q).righe[1]]; };
let [a, b, c] = conNatura("argilla");
ok(a.avviso === AV_PHI_COE && b.avviso === null && c.avviso === AV_E_SAB && a.valore !== null && c.valore !== null, "argilla");
[a, b, c] = conNatura("sabbia limosa");
ok(a.avviso === AV_PHI_COE && b.avviso === null && c.avviso === null, "sabbia limosa");
[a, b, c] = conNatura("ghiaia");
ok(a.avviso === null && b.avviso === AV_CU_GRA && c.avviso === AV_E_SAB, "ghiaia");
[a, b, c] = conNatura("riporto");
ok(a.avviso === null && b.avviso === null && c.avviso === null, "natura non riconosciuta: nessun avviso");
p = base([L(0.2, 1)], "argilla");
ok(phiLetture(p).righe[0].avviso === [AV_Z, AV_PHI_COE].join(" · ") && phiLetture(p).righe[0].valore > 0, "ordine degli avvisi di φ′");
// v1.0.2 (audit 4, D1): con N = 0 φ′, c_u, E′ e M «—» con il motivo, mai 0
p = base([L(0.2, 0)], "argilla");
for (const f of [phiLetture, cuLetture, eLetture, mLetture]) {
  const x = f(p).righe[0];
  ok(x.valore === null && x.avviso === null && x.motivo === "N = 0: correlazione non applicabile", `${f.name} con N = 0: ` + JSON.stringify(x));
}

// 4. senza valore: «—» con il motivo, mai 0
p = base();
for (const i of [1, 3]) ok(phi[i].valore === null && phi[i].motivo === `N60,E non calcolato: ${n60[i].motivo}`
  && cu[i].motivo === phi[i].motivo && e[i].motivo === phi[i].motivo, `motivo riga ${i}`);
p.strumento.E_R_percento = null;
ok([phiLetture, cuLetture, eLetture].every((f) => f(p).righe.every((x) => x.valore === null && x.motivo === "N60,E non calcolato: E_R non dichiarato")), "senza E_R");
p = base(); p.falda.non_rilevata = false;
ok(phiLetture(p).righe[0].valore === null && phiLetture(p).righe[0].motivo === "σ′v0 non calcolata: falda non dichiarata"
  && cuLetture(p).righe[0].valore !== null, "φ′ senza σ′v0; c_u calcolata");
p = base(undefined, "sabbia", null);
ok(eLetture(p).righe[0].valore === null && eLetture(p).righe[0].motivo === "caso di E′ non scelto per lo strato 1", "E′ senza caso");
p = base([L(4.8, null, "mancante"), L(5.0, 10)]);
p.strati = [{ ...p.strati[0], z_a_m: 4.9 }, { ...p.strati[0], id: "2", z_da_m: 4.9, caso_E: "pulite_OC" }];
ok(eLetture(p).righe[1].motivo === "lettura non assegnata a uno strato", "a cavallo senza scelta");
p.letture[1].assegnazione = "2";
ok(v1(eLetture(p).righe[1].valore) === "23,0", "a cavallo con scelta dello strato 2 (OC)");
p.letture[1].assegnazione = "esclusa";
ok(eLetture(p).righe[1].motivo === "lettura non assegnata a uno strato", "esclusa");
ok(phiLetture(nuovaProva()).righe.length === 0 && eLetture(nuovaProva()).righe.length === 0, "prova vuota");

// 5. vista: valori, avvisi uniti senza ripetizioni (Dr prima), motivo di E′ solo nel suggerimento
const r = vistaN160e(base()).righe;
ok(r[4].phi === phiLetture(base()).righe[4].valore && r[4].cu !== null && r[4].e !== null, "valori nella vista");
ok(r[0].avvisoKM === [AV_Z, AV_CU_GRA].join(" · "), "avvisi φ′ e c_u: " + r[0].avvisoKM);
ok(r[1].avvisoKM === "", "riga senza N60,E: nessuna ripetizione del motivo");
const r0 = vistaN160e(base([L(0.2, 0)], "argilla")).righe[0];
ok(r0.phi === null && r0.cu === null && !String(r0.avvisoKM).includes(AV_N0), "N = 0: nessun valore e nessun avviso ripetuto: " + JSON.stringify(r0));
const rn = vistaN160e(base(undefined, "sabbia", null)).righe[0];
ok(rn.e === null && rn.eMotivo === "caso di E′ non scelto per lo strato 1" && !rn.avvisoKM.includes("caso di E′"), "motivo di E′ fuori dalla colonna Avviso");
const rs = vistaN160e(base()).righe[8]; // σ′v0 = 350 kPa: (N1)60,E e Dr non calcolati, φ′ sì
ok(rs.valore === null && rs.phi !== null, "φ′ calcolato oltre 300 kPa");

// 6. catalogo e colonne
for (const [id, par, fonte, unita] of [
  ["phi", "Angolo di attrito φ′ da N60,E (Kulhawy & Mayne 1990)", "Kulhawy & Mayne 1990, EPRI EL-6800, eq. 4-11, p. 4-14", "°"],
  ["S_u", "Resistenza non drenata c_u da N60,E (Kulhawy & Mayne 1990)", "Kulhawy & Mayne 1990, EPRI EL-6800, eq. 4-59, p. 4-53", "kPa"],
  ["E_ds", "Modulo di Young drenato E′ da N60,E (Kulhawy & Mayne 1990)", "Kulhawy & Mayne 1990, EPRI EL-6800, eq. 5-26a–c, pp. 5-17 e 5-18", "MPa"]]) {
  const v = CATALOGO[id];
  ok(v && v.parametro === par && v.fonte === fonte && v.unita === unita && v.stato_fonte === "calcolabile_con_avvertenza" && calcolabile(id), `${id}: ` + JSON.stringify(v));
  ok(v.inclusione_documenti_ufficiali === "si" && v.derivazioni_automatiche === "nessuna" && v.avvertenza_obbligatoria === "si"
    && v.visibilita === "interfaccia_test_e_rapporto", `${id}: proprietà della bozza`);
}
ok(calcolabile("moduli") && CATALOGO.moduli.stato_fonte === "calcolabile_con_avvertenza" && /edometrico/.test(CATALOGO.moduli.parametro), "M calcolabile con avvertenza (v1.0.4): " + CATALOGO.moduli.parametro);
for (const id of ["N60", "N1_60"]) ok(!calcolabile(id), `${id} disabilitata`);
p = base();
const pr = colonnePrincipali(p).map((x) => x.id);
ok(JSON.stringify(pr.slice(pr.indexOf("N1_60_E"))) === JSON.stringify(["N1_60_E", "I_D", "phi", "S_u", "E_ds", "moduli"]), "ordine (M dalla v1.0): " + pr);
const et = Object.fromEntries(colonneVisibili(p).map((x) => [x.id, x.etichetta]));
ok(et.phi === "φ′ (°)" && et.S_u === "c_u (kPa)" && et.E_ds === "E′ (MPa)", "etichette: " + JSON.stringify(et));
const rc = righeCalcolate(p);
ok(rc[4].phi === phi[4].valore && rc[4].S_u === cu[4].valore && rc[4].E_ds === e[4].valore && rc[1].phi === null && rc[4].moduli === null, "righe calcolate");

// 7. file: caso_E salvato come dato di ingresso, valori mai salvati, nulla in stampa
const txt = serializza(p);
ok(txt.includes('"caso_E": "pulite_NC"') && !/"phi"|"S_u"|"E_ds"|Kulhawy/.test(txt), "nel file solo caso_E");
assert.deepEqual(deserializza(txt), p);
const senza = base(); delete senza.strati[0].caso_E;
ok(valida(senza).length === 0, "file della 0.4.1 senza caso_E valido");
for (const x of [null, "con_fini", "pulite_NC", "pulite_OC"]) { const q = base(undefined, "sabbia", x); ok(valida(q).length === 0, `caso_E ${x}`); }
const err = base(undefined, "sabbia", "NC");
ok(valida(err).includes("strati[0].caso_E: ammessi solo «con_fini», «pulite_NC», «pulite_OC» o vuoto"), "caso_E non valido: " + valida(err));
p.cantiere = "Esempio"; p.id = "DP1";
const testoBase = (d) => JSON.stringify({ ...d, sezioni: d.sezioni.filter((s) => !s.differenze).map(({ dichiarazioni, ...s }) => s) }); // v1.0.4: rapporto base, senza parametri, differenze e dichiarazioni di R_pd e β
const t = testoBase(datiStampa(p, { dataStampa: "10/12/2026", parametri: false }));
for (const parola of ["φ′", "c_u", "E′", "Kulhawy", "caso_E"]) ok(!t.includes(parola), `«${parola}» nella stampa`);

console.log("ok km1990:", n, "controlli");
