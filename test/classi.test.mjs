// Valori nominali delle classi DP (specifica approvata il 13/12/2026, claude/soilsite-classe-nominali-specifica.md).
// Fonte: EN ISO 22476-2:2005+A1:2011, Tab. 1 (p. 6); lavoro specifico per colpo della riga 6 come sostituita dall'A1:2011.
import assert from "node:assert/strict";
import { CLASSI_DP, valoriNominali, avvisiClasse } from "../modello/classi.js";
import { nuovaProva, serializza, deserializza } from "../modello/prova.js";
import { datiStampa } from "../modello/stampa.js";

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
// 1. tabella e unità SI (area in m², caduta in m)
const T = { DPL: [10, 0.1, 0.5, 0.01, 0.0010, 6, 3], DPM: [30, 0.3, 0.5, 0.01, 0.0015, 18, 6], DPH: [50, 0.5, 0.5, 0.01, 0.0015, 18, 6],
  "DPSH-A": [63.5, 0.5, 0.5, 0.01, 0.0016, 18, 6], "DPSH-B": [63.5, 0.5, 0.75, 0.02, 0.0020, 30, 8] };
ok(JSON.stringify(Object.keys(CLASSI_DP)) === JSON.stringify(Object.keys(T)), "cinque classi");
for (const [k, [m, tm, h, th, A, inc, aste]] of Object.entries(T)) {
  const c = CLASSI_DP[k];
  ok(c.m_kg === m && c.toll_m_kg === tm && c.h_m === h && c.toll_h_m === th && c.A_m2 === A && c.max_incudine_kg === inc && c.max_aste_kg_m === aste, `valori ${k}`);
}
ok(Object.isFrozen(CLASSI_DP) && Object.values(CLASSI_DP).every(Object.isFrozen), "tabella non modificabile");
// 2. coerenza: m·g·h/A contro il lavoro specifico della Tab. 1 (49, 98, 164, 195, 234 kJ/m²), scarto ±3 %
const W = { DPL: 49, DPM: 98, DPH: 164, "DPSH-A": 195, "DPSH-B": 234 };
for (const [k, w] of Object.entries(W)) { const c = CLASSI_DP[k], x = c.m_kg * 9.81 * c.h_m / c.A_m2 / 1000; ok(Math.abs(x / w - 1) <= 0.03, `lavoro specifico ${k}: ${x.toFixed(1)} vs ${w}`); }
// 3. valori da applicare: solo maglio, caduta, area; preset azzerato
ok(JSON.stringify(valoriNominali("DPSH-B")) === JSON.stringify({ m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, preset: null }), "valori applicati DPSH-B");
ok(valoriNominali(null) === null && valoriNominali("") === null && valoriNominali("XX") === null, "nessun valore senza classe");
// 4. avviso di tolleranza: limiti compresi; solo maglio e caduta
const s = (x) => ({ ...nuovaProva().strumento, classe: "DPSH-B", m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, ...x });
for (const m of [63.0, 63.5, 64.0]) ok(avvisiClasse(s({ m_maglio_kg: m })).length === 0, `maglio ${m} conforme`);
for (const h of [0.73, 0.77]) ok(avvisiClasse(s({ h_caduta_m: h })).length === 0, `caduta ${h} conforme`);
ok(JSON.stringify(avvisiClasse(s({ m_maglio_kg: 64.1 }))) === JSON.stringify(["Massa del maglio 64,1 kg fuori dalla tolleranza della classe DPSH-B (63,5 ± 0,5 kg; EN ISO 22476-2:2005+A1:2011, Tab. 1)."]), "testo avviso maglio");
ok(avvisiClasse(s({ m_maglio_kg: 62.9 })).length === 1, "maglio 62,9 fuori");
ok(JSON.stringify(avvisiClasse(s({ h_caduta_m: 0.78 }))) === JSON.stringify(["Altezza di caduta 0,78 m fuori dalla tolleranza della classe DPSH-B (0,75 ± 0,02 m; EN ISO 22476-2:2005+A1:2011, Tab. 1)."]), "testo avviso caduta");
ok(avvisiClasse(s({ A_punta_m2: 0.005, m_incudine_guida_kg: 99, m_aste_per_m_kg_m: 99 })).length === 0, "nessun avviso su area, incudine, aste");
ok(avvisiClasse(s({ classe: null, m_maglio_kg: 99 })).length === 0, "senza classe nessun avviso");
ok(avvisiClasse(s({ preset: "AGI 1977", m_maglio_kg: 73 })).length === 0, "con preset AGI nessun avviso di classe");
ok(avvisiClasse(s({ m_maglio_kg: null, h_caduta_m: null })).length === 0, "campi vuoti: nessun avviso di tolleranza");
// 5. stampa: avviso nella sezione 7 con lo stesso testo
const p = nuovaProva(); Object.assign(p, { cantiere: "Esempio", id: "DP1" }); Object.assign(p.strumento, s({ m_maglio_kg: 65 }));
p.letture = [{ z_m: 0.2, N: 3, Nr: 0, stato: "valida" }];
ok(datiStampa(p, { dataStampa: "13/12/2026" }).sezioni[6].avvisi.includes(avvisiClasse(p.strumento)[0]), "avviso in stampa §7");
// 6. file: nessun campo nuovo
const q = nuovaProva(); q.strumento.classe = "DPH";
ok(serializza(deserializza(serializza(q))) === serializza(q), "file invariato");
console.log("ok classi:", n, "controlli");
