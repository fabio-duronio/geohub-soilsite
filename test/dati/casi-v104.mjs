// Ingressi senza scelte di comportamento e uscite delle correlazioni: usati da test/riferimento-v104.test.mjs.
// Le uscite attese (riferimento-v104.json) sono generate con i moduli della 1.0.4 (commit eca3da3):
//   node test/dati/genera-v104.mjs <cartella del repository alla 1.0.4>
export const NATURE = ["sabbia", "sabbia limosa", "argilla", "ghiaia", "riporto", "torba", "blocchi", "limo"];

const strati = (extra) => NATURE.map((natura, i) => ({ id: String(i + 1), z_da_m: i, z_a_m: i + 1, natura, gamma_kN_m3: 18, gamma_sat_kN_m3: 20, note: "", ...extra }));

export function provaDP() {
  return { versione_schema: 1, id: "DP", cantiere: "", data_prova: "", note: "",
    strumento: { classe: null, preset: null, m_maglio_kg: 63.5, h_caduta_m: 0.75, A_punta_m2: 0.002, angolo_punta_deg: 90, passo_m: 0.2,
      m_aste_per_m_kg_m: 6, lunghezza_aste_m: 1, m_incudine_guida_kg: 18, E_R_percento: 75, E_R_origine: "dichiarato", E_R_motivazione: "caso",
      rivestimento_usato: false, H_rivestimento_m: null, note: "" },
    letture: Array.from({ length: 5 * NATURE.length }, (_, i) => ({ z_m: (i + 1) / 5, N: i % 13, Nr: 0, stato: "valida" })),
    strati: strati({ caso_E: "con_fini", PI: 30 }), falda: { quota_m: 2.5, non_rilevata: false, note: "" },
    parametri_scelti: {}, impostazioni_statistiche: { soglia_poco_rappresentative: 5, soglia_limitato: 10 } };
}

export function provaCPTM(nuovaProvaCptm) {
  const p = nuovaProvaCptm();
  p.strumento.unita = "MPa"; p.strumento.passo_nominale_m = 0.2;
  p.strati = strati({ compressibilita: "media", OCR: 1, alfa_M: 2, alfa_M_origine: "da_letteratura", alfa_M_motivazione: "caso", N_k: 15, N_k_origine: "da_letteratura", N_k_motivazione: "caso" });
  p.letture = Array.from({ length: 5 * NATURE.length }, (_, i) => ({ z_m: (i + 1) / 5, qc: 1 + (i % 9) * 1.5, fs: 0.05, stato: "valida" }));
  p.falda.quota_m = 2.5;
  return p;
}

/** Tutte le uscite per riga (valori, motivi, avvisi) con i moduli della cartella `radice` (URL). */
// Varianti: PI assente, E′ pulite OC, falda non rilevata, rivestimento.
function varianteDP() {
  const d = provaDP();
  d.strati = strati({ caso_E: "pulite_OC" });
  d.falda = { quota_m: null, non_rilevata: true, note: "" };
  Object.assign(d.strumento, { rivestimento_usato: true, H_rivestimento_m: 0.75 });
  d.letture.forEach((r) => { r.Nr = 1; });
  return d;
}

export async function uscite(radice) {
  const m = async (f) => import(new URL(f, radice));
  const [ns, n6, n1, cn, dr, km, rpd, beta, cu, cs, cptm] = await Promise.all(["moduli/nspteq.js", "moduli/n60e.js", "moduli/n160e.js", "moduli/cn.js",
    "moduli/dr.js", "moduli/km1990.js", "moduli/rpd.js", "moduli/beta.js", "moduli/cu-cptm.js", "moduli/cptm-sabbie.js", "modello/cptm.js"].map(m));
  const d = provaDP(), c = provaCPTM(cptm.nuovaProvaCptm), v = varianteDP();
  return JSON.parse(JSON.stringify({
    beta: beta.calcolaBeta(d.strumento), nspt: ns.nsptEqLetture(d), n60: n6.n60eLetture(d), cn: cn.cnLetture(d), n160: n1.n160eLetture(d),
    dr: dr.drLetture(d), phi: km.phiLetture(d), cu: km.cuLetture(d), e: km.eLetture(d), m: km.mLetture(d), rpd: rpd.rpdLetture(d),
    cu_cptm: cu.cuCptmLetture(c), sabbie: cs.cptmSabbieLetture(c),
    variante: { dr: dr.drLetture(v), phi: km.phiLetture(v), cu: km.cuLetture(v), e: km.eLetture(v), m: km.mLetture(v), rpd: rpd.rpdLetture(v), nspt: ns.nsptEqLetture(v) },
  }));
}
