// A5 (v1.1, scheda approvata il 17/12/2026): comportamento sabbioso o coesivo per strato con motivazione.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comportamento, comportamentoAutomatico, comportamentoDichiarato } from "../modello/comportamento.js";
import { mLetture, phiLetture, cuLetture, eLetture, PA_KM } from "../moduli/km1990.js";
import { drLetture } from "../moduli/dr.js";
import { cptmSabbieLetture, alfaSabbie, calcolaM, AVVISO_COESIVO, AVVISO_M_TORBA, AVVISO_M_NATURA_IGNOTA } from "../moduli/cptm-sabbie.js";
import { cuCptmLetture } from "../moduli/cu-cptm.js";
import { validaCptm } from "../modello/cptm.js";
import { nuovaProvaCptm } from "../modello/cptm.js";
import { etichettaAvviso as breve } from "../app/avvisi.js";
import { csvLetture } from "../modello/csv.js";
import { valida } from "../modello/prova.js";
import { ingressiDichiarati } from "../modello/sintesi.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// 1. Automatico e dichiarato
for (const [natura, atteso] of [["sabbia limosa", "coesivo"], ["argilla", "coesivo"], ["sabbia", "sabbioso"], ["ghiaia", "sabbioso"], ["riporto", null]])
  ok(comportamentoAutomatico({ natura }) === atteso, `automatico «${natura}»`);
const scelto = { id: "1", natura: "sabbia limosa", comportamento: "sabbioso", comportamento_motivazione: "fini non plastici" };
ok(comportamento(scelto) === "sabbioso" && comportamentoDichiarato(scelto) === "sabbioso", "la scelta motivata prevale");
ok(comportamentoDichiarato({ ...scelto, comportamento_motivazione: "  " }) === null, "senza motivazione non vale");

// 2. DP: sabbia limosa sotto falda con PI
const p = JSON.parse(readFileSync("test/dati/p2-ricostruzione.json", "utf8"));
p.strati = [{ id: "1", z_da_m: 0, z_a_m: 20, natura: "sabbia limosa", gamma_kN_m3: 19, gamma_sat_kN_m3: 20, note: "", caso_E: "con_fini", PI: 30 }];
const k = 10; // lettura valida a 3,3 m
const con = (extra) => { const q = structuredClone(p); Object.assign(q.strati[0], extra); return q; };
const base = { m: mLetture(p).righe, phi: phiLetture(p).righe, cu: cuLetture(p).righe, e: eLetture(p).righe, dr: drLetture(p).righe };
ok(base.m[k].valore !== null, "automatico: M coesivi");
const s = con({ comportamento: "sabbioso", comportamento_motivazione: "fini non plastici" });
ok(mLetture(s).righe[k].valore === null && /dichiarato sabbioso/.test(mLetture(s).righe[k].motivo), "sabbioso: M «—» con motivo");
for (const [g, f] of [["phi", phiLetture], ["cu", cuLetture], ["e", eLetture], ["dr", drLetture]])
  ok(f(s).righe.every((r, i) => r.valore === base[g][i].valore), `sabbioso: ${g} invariato`);
ok(/comportamento dichiarato: sabbioso \(natura: sabbia limosa\)/.test(phiLetture(s).righe[k].avviso) && !/componente coesiva/.test(phiLetture(s).righe[k].avviso), "φ′: la nota sostituisce l'avviso");
ok(/correlazione per terreni coesivi/.test(cuLetture(s).righe[k].avviso), "c_u: contrasto segnalato");
const t = con({ natura: "torba", comportamento: "sabbioso", comportamento_motivazione: "x" });
ok(/componente coesiva/.test(phiLetture(t).righe[k].avviso), "torba: l'avviso resta");
const c = con({ natura: "sabbia", comportamento: "coesivo", comportamento_motivazione: "matrice fine prevalente" });
ok(mLetture(c).righe[k].valore === base.m[k].valore && /dichiarato: coesivo/.test(mLetture(c).righe[k].avviso), "coesivo su «sabbia»: M da f(PI)");
const sm = con({ comportamento: "coesivo" });
ok(mLetture(sm).righe[k].valore === null && /senza motivazione/.test(mLetture(sm).righe[k].motivo), "senza motivazione: M «—»");

// 3. CPTM
const q = nuovaProvaCptm(); q.strumento.unita = "MPa"; q.strumento.passo_nominale_m = 0.2;
q.strati = [{ id: "1", z_da_m: 0, z_a_m: 1, natura: "sabbia limosa", gamma_kN_m3: 19, gamma_sat_kN_m3: 20, compressibilita: "media", OCR: 1, alfa_M: 2, alfa_M_origine: "da_letteratura", alfa_M_motivazione: "x" }];
q.letture = [{ z_m: 0.6, qc: 5, fs: 0.05, stato: "valida" }]; q.falda.quota_m = 0.2;
const conQ = (extra) => { const r = structuredClone(q); Object.assign(r.strati[0], extra); return cptmSabbieLetture(r).righe[0]; };
const a = cptmSabbieLetture(q).righe[0];
ok(a.via_M === "coesivi" && a.M === calcolaM(2, 5000), "automatico: M = α·q_c");
const sab = conQ({ comportamento: "sabbioso", comportamento_motivazione: "x" });
ok(sab.via_M === "sabbie" && Math.abs(sab.M - alfaSabbie(100 * a.dr, true) * a.qcE / 1000) < 1e-9, "sabbioso: M = α·q_c,E");
ok(sab.dr === a.dr && sab.phi === a.phi, "Dr e φ′ invariati");
const coe = conQ({ natura: "sabbia", comportamento: "coesivo", comportamento_motivazione: "x" });
ok(coe.via_M === "coesivi" && coe.M === calcolaM(2, 5000), "coesivo su «sabbia»");
const no = conQ({ comportamento: "sabbioso" });
ok(no.M === null && /senza motivazione/.test(no.motivoM) && no.dr === a.dr, "senza motivazione: solo M «—»");

// 3b. Note, torba e strati dichiarati (audit)
const dich = { comportamento: "sabbioso", comportamento_motivazione: "x" };
ok(/dichiarato: sabbioso/.test(eLetture(s).righe[k].avviso), "E′ DP: nota dichiarata");
for (const natura of ["torba", "argilla"]) {
  const a2 = drLetture(con({ natura, ...dich })).righe[k].avviso;
  ok(/comportamento dichiarato/.test(a2) && /componente coesiva/.test(a2) === (natura === "torba"), `Dr DP su ${natura} dichiarata sabbiosa`);
}
const tor = conQ({ natura: "torba", ...dich });
ok(tor.avvisoM.includes(AVVISO_M_TORBA) && tor.avvisoDr.includes(AVVISO_COESIVO) && tor.avvisoM.includes("comportamento dichiarato"), "CPTM torba: avviso in Dr e in M");
ok(conQ({ natura: "riporto", ...dich }).avvisoM.includes(AVVISO_M_NATURA_IGNOTA), "CPTM natura ignota: avviso di M");
const qNk = structuredClone(q); Object.assign(qNk.strati[0], { N_k: 15, N_k_origine: "da_letteratura", N_k_motivazione: "x", ...dich });
ok(/dichiarato: sabbioso .*correlazione per terreni coesivi/.test(cuCptmLetture(qNk).righe[0].avviso), "c_u CPTM: nota dichiarata");
const sv0 = structuredClone(q); sv0.falda = { quota_m: null, non_rilevata: false, note: "" }; sv0.strati[0].comportamento = "sabbioso";
ok(/senza motivazione/.test(cptmSabbieLetture(sv0).righe[0].motivoM), "il motivo «senza motivazione» non è sovrascritto");
const qx = structuredClone(q); qx.strati[0].comportamento = "altro";
ok(validaCptm(qx).some((e) => /comportamento/.test(e)), "CPTM: valore non ammesso");
ok(ingressiDichiarati(con({ comportamento: "coesivo" })).righe[0].at(-2) === "coesivo (non applicato: manca la motivazione)", "rapporto: scelta non applicata");
for (const [testo, etichetta] of [["comportamento dichiarato: sabbioso (natura: x)", "comportam. dichiarato"],
  ["comportamento dichiarato: sabbioso (natura: x); correlazione per terreni coesivi", "comportam. in contrasto"],
  ["M: comportamento sabbioso scelto senza motivazione (strato 1)", "manca motivazione"]])
  ok(breve(testo) === etichetta, `etichetta breve «${etichetta}»: ${breve(testo)}`);

const qc = structuredClone(q); Object.assign(qc.strati[0], { natura: "sabbia", comportamento: "coesivo", comportamento_motivazione: "x" });
ok(csvLetture(qc).split("comportamento dichiarato: coesivo").length === 2, "CSV CPTM: nota non ripetuta");

// 4. File e ingressi dichiarati
ok(valida(s).length === 0, "file con la scelta: valido: " + valida(s).join("; "));
ok(valida(con({ comportamento: "altro" })).some((e) => /comportamento/.test(e)), "valore non ammesso");
ok(!ingressiDichiarati(p).intestazione.includes("Comportamento"), "senza scelte: tabella invariata");
const I = ingressiDichiarati(s);
ok(I.intestazione.at(-2) === "Comportamento" && I.righe[0].at(-2) === "sabbioso" && I.righe[0].at(-1) === "fini non plastici", "scelta e motivazione nel rapporto");
console.log(`ok comportamento (${n} controlli)`);
