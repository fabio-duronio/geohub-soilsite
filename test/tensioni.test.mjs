// Tensioni verticali σv0, u0, σ′v0 per lettura (specifica approvata il 08/12/2026, claude/soilsite-tensioni-specifica.md).
// Fonte: AGI 1977, «Simboli e definizioni»: σ′ = σ − u (p. 93); h = u/γw + z (p. 95). Caso numerico interno, dichiarato tale.
import assert from "node:assert/strict";
import { tensioniLetture, tensioneA, GAMMA_W, DICHIARAZIONE_TENSIONI } from "../moduli/tensioni.js";
import { nuovaProva, valida, serializza, deserializza, righeCalcolate } from "../modello/prova.js";
import { CATALOGO, calcolabile } from "../catalogo/catalogo.js";

const close = (a, b, t = 1e-9) => assert.ok(a !== null && Math.abs(a - b) <= t, `${a} ≠ ${b}`);
const S = (id, da, a, g = null, gs = null) => ({ id, z_da_m: da, z_a_m: a, natura: "", gamma_kN_m3: g, gamma_sat_kN_m3: gs, note: "" });
const L = (z, N = 5) => (N === "P" ? { z_m: z, N: null, Nr: null, stato: "preforo" }
  : N === "R" ? { z_m: z, N: null, Nr: null, stato: "rifiuto" }
  : N === null ? { z_m: z, N: null, Nr: null, stato: "mancante" } : { z_m: z, N, Nr: 0, stato: "valida" });
const esempio = () => { const p = nuovaProva(); p.strati = [S("1", 0, 2, 18, 19), S("2", 2, 5, 17, 20)]; p.falda.quota_m = 1.5; return p; };

// 1. costante e caso interno della specifica
assert.equal(GAMMA_W, 9.81);
let p = esempio();
let t = tensioneA(p, 3.0);
close(t.sigma_v0, 56.5); close(t.u0, 14.715); close(t.sigma_v0_eff, 41.785); assert.equal(t.motivo, null);
const atteso = { 0: [0, 0], 1.0: [18, 0], 1.5: [27, 0], 2.0: [36.5, 4.905], 5.0: [96.5, 34.335] };
for (const [z, [sv, u]] of Object.entries(atteso)) { t = tensioneA(p, Number(z)); close(t.sigma_v0, sv); close(t.u0, u); close(t.sigma_v0_eff, sv - u); }

// 2. per lettura: tutte le righe con z, di qualunque stato
p.letture = [L(0.2, "P"), L(1.0), L(1.2, null), L(2.0, "R"), L(3.0, 0)];
assert.deepEqual(valida(p), []);
let r = tensioniLetture(p);
assert.equal(r.righe.length, 5);
assert.ok(r.righe.every((x) => x.sigma_v0 !== null && x.sigma_v0_eff !== null));
close(r.righe[0].sigma_v0, 3.6); close(r.righe[4].sigma_v0_eff, 41.785);
assert.deepEqual(r.errori, []);

// 3. falda a 0 m: tutto con γsat; falda sotto l'ultima lettura: u0 = 0 ovunque
p = esempio(); p.falda.quota_m = 0; t = tensioneA(p, 3.0); close(t.sigma_v0, 19 * 2 + 20); close(t.u0, 29.43);
p = esempio(); p.falda.quota_m = 10; t = tensioneA(p, 3.0); close(t.sigma_v0, 18 * 2 + 17); close(t.u0, 0);
// falda su un limite di strato
p = esempio(); p.falda.quota_m = 2; t = tensioneA(p, 3.0); close(t.sigma_v0, 36 + 20); close(t.u0, 9.81);

// 4. falda non dichiarata: σv0 con γ, u0 e σ′v0 non calcolate, avviso
p = esempio(); p.falda.quota_m = null; p.letture = [L(1.0), L(3.0)];
r = tensioniLetture(p);
close(r.righe[1].sigma_v0, 18 * 2 + 17); assert.equal(r.righe[1].u0, null); assert.equal(r.righe[1].sigma_v0_eff, null);
assert.ok(r.avvisi.some((a) => a.startsWith("Falda non dichiarata")), r.avvisi.join(" | "));
// falda non rilevata: u0 = 0, σ′v0 = σv0
p.falda.non_rilevata = true; assert.deepEqual(valida(p), []);
r = tensioniLetture(p);
close(r.righe[1].u0, 0); close(r.righe[1].sigma_v0_eff, 53);
assert.ok(!r.avvisi.some((a) => a.startsWith("Falda non dichiarata")));
assert.ok(r.dichiarazioni.some((d) => d.includes("Falda non rilevata")));
// quota e «non rilevata» insieme: errore nei dati
p.falda.quota_m = 3; assert.ok(valida(p).some((e) => e.includes("non rilevata")));
const nr = nuovaProva(); nr.falda.non_rilevata = "sì"; assert.ok(valida(nr).some((e) => e.includes("non_rilevata")));
// file della v0.1 senza il campo: valido
const v01 = nuovaProva(); delete v01.falda.non_rilevata; assert.deepEqual(valida(v01), []);

// 5. strati mancanti: lacuna, γ vuoto, oltre l'ultimo strato; righe più profonde senza valore
p = esempio(); p.strati = [S("1", 0, 2, 18, 19), S("2", 2.5, 5, 17, 20)]; p.letture = [L(1.0), L(2.4), L(3.0)];
r = tensioniLetture(p);
close(r.righe[0].sigma_v0, 18); assert.equal(r.righe[1].sigma_v0, null); assert.equal(r.righe[2].sigma_v0, null);
assert.ok(r.righe[1].motivo.includes("lacuna") && r.righe[1].motivo.includes("2,0") && r.righe[1].motivo.includes("2,5"), r.righe[1].motivo);
p = esempio(); p.strati[1].gamma_sat_kN_m3 = null; p.letture = [L(1.0), L(2.2), L(3.0)];
r = tensioniLetture(p);
close(r.righe[0].sigma_v0, 18); // 2,0–2,2 è sotto falda: serve γsat dello strato 2
assert.equal(r.righe[1].sigma_v0, null); assert.ok(r.righe[1].motivo.includes("γsat dello strato 2"), r.righe[1].motivo);
p = esempio(); p.strati[0].gamma_kN_m3 = null; p.letture = [L(1.0)];
assert.ok(tensioniLetture(p).righe[0].motivo.includes("γ dello strato 1"));
p = esempio(); p.letture = [L(5.0), L(5.2)]; r = tensioniLetture(p);
close(r.righe[0].sigma_v0, 96.5); assert.equal(r.righe[1].sigma_v0, null); assert.ok(r.righe[1].motivo.includes("oltre l'ultimo strato"));
p = esempio(); p.strati = [S("1", 0.4, 5, 18, 19)]; p.letture = [L(1.0)];
assert.ok(tensioniLetture(p).righe[0].motivo.includes("lacuna"));
p = esempio(); p.strati = []; p.letture = [L(1.0)];
assert.ok(tensioniLetture(p).righe[0].motivo.includes("nessuno strato"));
// ogni motivo di non calcolo è riportato una volta tra gli avvisi
p = esempio(); p.strati[1].gamma_sat_kN_m3 = null; p.letture = [L(2.2), L(2.4)];
r = tensioniLetture(p); assert.equal(r.avvisi.filter((a) => a.includes("γsat dello strato 2")).length, 1);

// 6. controlli bloccanti: γsat ≤ γw, γsat < γ → nessun valore
for (const [g, gs, testo] of [[18, 9.81, "γsat ≤ γw"], [18, 9, "γsat ≤ γw"], [20, 19, "γsat < γ"]]) {
  p = esempio(); p.strati[1].gamma_kN_m3 = g; p.strati[1].gamma_sat_kN_m3 = gs; p.letture = [L(1.0), L(3.0)];
  r = tensioniLetture(p);
  assert.ok(r.errori.some((e) => e.includes("strato 2") && e.includes(testo)), r.errori.join(" | "));
  assert.ok(r.righe.every((x) => x.sigma_v0 === null && x.u0 === null && x.sigma_v0_eff === null));
}
// avviso di unità non bloccante fuori da 11–27 kN/m³
p = esempio(); p.strati[0].gamma_kN_m3 = 1.8; p.strati[0].gamma_sat_kN_m3 = 30; p.letture = [L(1.0)];
r = tensioniLetture(p);
assert.deepEqual(r.errori, []); close(r.righe[0].sigma_v0, 1.8);
assert.equal(r.avvisi.filter((a) => a.includes("11–27 kN/m³")).length, 2);

// 7. catalogo, riga calcolata, file: solo input
for (const id of ["sigma_v0", "u0", "sigma_v0_eff"]) { assert.ok(calcolabile(id), id); assert.equal(CATALOGO[id].stato_fonte, "documentata"); }
assert.ok(CATALOGO.sigma_v0_eff.fonte.includes("AGI 1977"));
p = esempio(); p.letture = [L(3.0)];
const rc = righeCalcolate(p)[0];
close(rc.sigma_v0, 56.5); close(rc.u0, 14.715); close(rc.sigma_v0_eff, 41.785);
const txt = serializza(p);
for (const k of ["sigma_v0", "u0", "sigma_v0_eff"]) assert.ok(!txt.includes(`"${k}"`), k);
assert.deepEqual(deserializza(txt), p);
assert.equal(nuovaProva().falda.non_rilevata, false);
assert.ok(DICHIARAZIONE_TENSIONI.includes("9,81") && DICHIARAZIONE_TENSIONI.includes("AGI 1977"));
// nessun'altra grandezza si sblocca (N_SPT,eq in bozza: test/nspteq.test.mjs)
for (const id of ["N60", "N1_60"]) assert.ok(!calcolabile(id), id); // M (moduli) calcolabile in bozza dalla v1.0
console.log("ok tensioni");
