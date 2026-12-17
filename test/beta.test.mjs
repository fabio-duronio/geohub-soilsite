// Coefficiente β di normalizzazione energetica DP/SPT (specifica approvata il 08/12/2026, claude/soilsite-beta-specifica.md).
// Fonte: EN ISO 22476-2:2005, Allegato E (informativo), eq. E.3, p. 26, con m′ = 0 in entrambe le prove (convenzione C1);
// prova SPT di riferimento: AGI 1977, §8.1 (63,5 kg; 0,76 m; Ø 51 mm; 0,30 m). Caso numerico interno, dichiarato tale.
import assert from "node:assert/strict";
import { calcolaBeta, SPT_RIFERIMENTO, DICITURA_BETA, RIFERIMENTI_BETA } from "../moduli/beta.js";
import { CATALOGO, calcolabile } from "../catalogo/catalogo.js";
import { colonneVisibili } from "../modello/colonne.js";
import { nuovaProva, serializza } from "../modello/prova.js";
import { datiStampa } from "../modello/stampa.js";

const close = (a, b, t = 5e-4) => assert.ok(a !== null && Math.abs(a - b) <= t, `${a} ≠ ${b}`);
const strumento = (x) => ({ m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, passo_m: 0.2, ...x });

// 1. prova SPT di riferimento (AGI 1977, §8.1)
assert.equal(SPT_RIFERIMENTO.m_kg, 63.5);
assert.equal(SPT_RIFERIMENTO.h_m, 0.76);
assert.equal(SPT_RIFERIMENTO.diametro_m, 0.051);
assert.equal(SPT_RIFERIMENTO.delta_m, 0.30);
close(SPT_RIFERIMENTO.A_m2, Math.PI / 4 * 0.051 ** 2, 1e-12);
assert.ok(Object.isFrozen(SPT_RIFERIMENTO));

// 2. casi interni della specifica
let b = calcolaBeta(strumento());
assert.equal(b.ok, true); close(b.beta, 1.512);
b = calcolaBeta({ m_maglio_kg: 73, h_caduta_m: 0.75, A_punta_m2: Math.PI / 4 * 0.0508 ** 2, passo_m: 0.3 });
close(b.beta, 1.143);
b = calcolaBeta({ m_maglio_kg: 63.5, h_caduta_m: 0.76, A_punta_m2: SPT_RIFERIMENTO.A_m2, passo_m: 0.3 });
close(b.beta, 1, 1e-12);
// lavoro specifico nominale per colpo (kJ/m²) delle due prove, mostrato in interfaccia
b = calcolaBeta(strumento());
close(b.lavoro_DP_kJ_m2, 63.5 * 9.81 * 0.75 / 0.002 / 1000, 1e-9);
close(b.lavoro_SPT_kJ_m2, 63.5 * 9.81 * 0.76 / SPT_RIFERIMENTO.A_m2 / 1000, 1e-9);
close(b.beta, (b.lavoro_DP_kJ_m2 / 0.2) / (b.lavoro_SPT_kJ_m2 / 0.3), 1e-12);

// 3. convenzione C1: le masse di aste, incudine e guida non entrano
const conMasse = calcolaBeta(strumento({ m_aste_per_m_kg_m: 8, lunghezza_aste_m: 1, m_incudine_guida_kg: 30 }));
close(conMasse.beta, calcolaBeta(strumento()).beta, 1e-12);

// 4. dati mancanti o non validi: nessun valore, motivo esplicito
for (const [k, nome] of [["m_maglio_kg", "massa del maglio"], ["h_caduta_m", "altezza di caduta"], ["A_punta_m2", "area della punta"], ["passo_m", "passo di misura"]]) {
  for (const v of [null, undefined, 0, -1, NaN]) {
    const r = calcolaBeta(strumento({ [k]: v }));
    assert.equal(r.ok, false, `${k} = ${v}`); assert.equal(r.beta, null); assert.ok(r.motivo.includes(nome), r.motivo);
  }
}
const vuoto = calcolaBeta({});
assert.equal(vuoto.motivo, "manca: massa del maglio, altezza di caduta, area della punta, passo di misura");
assert.equal(calcolaBeta(undefined).ok, false);

// 5. dicitura approvata e riferimenti
assert.equal(DICITURA_BETA,
  "β — coefficiente di normalizzazione energetica DP/SPT, metodo di Pasqualini (1983), Tav. 11.2, nota (**), p. 82, con la SPT di riferimento AGI 1977. " +
  "Rapporto tra il lavoro specifico nominale per colpo e per unità di avanzamento della prova DP e quello della prova SPT di riferimento: " +
  "N_SPT,eq = β · N_DP. Le masse delle aste e dell'incudine non sono incluse né nella DP " +
  "né nella SPT. L'ipotesi di uguale resistenza dinamica tra punta conica DP e campionatore SPT è un'assunzione di " +
  "normalizzazione, non una misura. β non è una conversione normativa NDP→NSPT; N_SPT,eq è un valore normalizzato, " +
  "non una misura SPT (Pasqualini 1983, pp. 80–81; AGI 1977, §8.2.1).");
assert.ok(RIFERIMENTI_BETA.some((r) => r.includes("EN ISO 22476-2") && r.includes("E.3") && r.includes("Tav. 11.2, nota (**), p. 82") && r.includes("N_SPT,eq = β · N_DP")));
assert.ok(RIFERIMENTI_BETA.some((r) => r.includes("1,532") && r.includes("+1,3 %")) && RIFERIMENTI_BETA.some((r) => r.includes("pp. 80–81")));
// differenza dichiarata: SPT della Tav. 11.2 (0,75 m; area di Ø 51 mm) contro SPT AGI 1977 (0,76 m), DPSH-B 20 cm²
{ const b = calcolaBeta({ m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 20e-4, passo_m: 0.2 }).beta, bP = (63.5 * 0.75 / (20e-4 * 0.2)) / (63.5 * 0.75 / (Math.PI / 4 * 0.051 ** 2 * 0.3));
  assert.ok(Math.abs(b - 1.512) < 5e-4 && Math.abs(bP - 1.532) < 5e-4 && Math.abs(bP / b - 1.013) < 1e-3, `β ${b}, β con SPT di Pasqualini ${bP}`); }
assert.ok(RIFERIMENTI_BETA.some((r) => r.includes("AGI 1977") && r.includes("§8.1")));

// 6. catalogo: bozza, calcolabile, fuori dai documenti ufficiali; le correlazioni restano disabilitate
// (N_SPT,eq è abilitato in bozza dalla specifica del 08/12/2026: test/nspteq.test.mjs)
assert.equal(CATALOGO.beta.stato_fonte, "calcolabile_con_avvertenza"); // v1.0.4 (17/12/2026): Pasqualini 1983 letto sull'originale
assert.ok(calcolabile("beta"));
assert.equal(CATALOGO.beta.inclusione_documenti_ufficiali, "si"); // v1.0.4: β nello Strumento del rapporto
assert.equal(CATALOGO.beta.derivazioni_automatiche, "nessuna");
assert.equal(CATALOGO.beta.visibilita, "interfaccia_test_e_rapporto");
for (const id of ["N60", "N1_60"]) assert.ok(!calcolabile(id), id); // M (moduli) calcolabile in bozza dalla v1.0
// β è un valore per prova, non una colonna delle letture
const p = nuovaProva(); Object.assign(p.strumento, strumento());
assert.ok(!colonneVisibili(p).some((c) => c.id === "beta"));

// 7. non salvata nel JSON; dalla v1.0.4 nel rapporto
assert.ok(!serializza(p).includes("beta"));
p.cantiere = "Esempio"; p.id = "DP1";
p.letture = [{ z_m: 0.2, N: 5, Nr: 0, stato: "valida" }, { z_m: 0.4, N: 6, Nr: 0, stato: "valida" }];
// v1.0.4: β nello Strumento del rapporto e dicitura tra le dichiarazioni delle letture
const ds = datiStampa(p, { dataStampa: "08/12/2026" });
assert.equal(Object.fromEntries(ds.sezioni[1].righe)["β (Pasqualini 1983; SPT di riferimento AGI 1977)"], calcolaBeta(p.strumento).beta.toFixed(3).replace(".", ","));
assert.ok(ds.sezioni[5].dichiarazioni.includes(DICITURA_BETA), "dicitura di β nel rapporto");

console.log("ok beta");

// Confronto delle SPT di riferimento (v1.1, scheda approvata il 17/12/2026): AGI 1977 (0,76 m) resta il riferimento.
// Con la caduta di Pasqualini (0,75 m, Tav. 11.2) e area da Ø 51 mm β cresce di 0,76/0,75 per qualunque strumento.
{ const A = Math.PI / 4 * 0.051 ** 2;
  for (const [m, h, area, passo, agi] of [[63.5, 0.75, 0.0020, 0.2, 1.512], [63.5, 0.50, 0.0016, 0.2, 1.260], [30, 0.50, 0.0015, 0.1, 1.270]]) {
    const b = calcolaBeta({ m_maglio_kg: m, h_caduta_m: h, A_punta_m2: area, passo_m: passo }).beta;
    const pasqualini = (m * h / (area * passo)) / (63.5 * 0.75 / (A * 0.30));
    assert.ok(Math.abs(b - agi) < 0.001, `β AGI ${agi}`);
    assert.ok(Math.abs(pasqualini / b - 0.76 / 0.75) < 1e-9, "rapporto 0,76/0,75");
  }
  // α della Tav. 11.2 (rispetto alla DPB) riprodotti con i valori tabellari [A (m²), m (kg), h (m), e (m), α stampato].
  // DPL è un'eccezione: dai dati di riga risulta 2,38, la tavola stampa 2,30.
  const Q = ([area, m, h, e]) => m * h / (area * e), DPB = [0.002, 63.5, 0.75, 0.20, 1.00];
  for (const riga of [DPB, [0.003, 63.5, 0.75, 0.20, 1.50], [0.002, 73, 0.75, 0.30, 1.30], [0.001, 30, 0.20, 0.10, 1.98], [0.001, 20, 0.20, 0.10, 2.98], [0.002, 63.5, 0.75, 0.30, 1.50]])
    assert.ok(Math.abs(Q(DPB) / Q(riga) - riga[4]) <= 0.01, `α tabellare ${riga[4]}`);
  assert.ok(Math.abs(Q(DPB) / Q([0.001, 10, 0.50, 0.10]) - 2.381) < 0.001, "DPL: 2,38 dai dati di riga (tavola: 2,30)");
  console.log("ok confronto SPT di riferimento e Tav. 11.2"); }
