// Catalogo dei metodi (versione in modello/stampa.js, VERSIONE_CATALOGO): una voce per ogni grandezza che può diventare una colonna del rapporto.
// Regola: nessuna colonna compare se la voce non è `calcolabile`.
const voce = (id, parametro, stato_fonte, stato_uso, extra = {}) => ({
  id, parametro, stato_fonte, stato_uso, ...extra,
});
export const CATALOGO = Object.freeze({
  R_pd: voce("R_pd", "Resistenza dinamica alla punta", "bozza", "calcolabile", {
    inclusione_documenti_ufficiali: "no", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_e_test_interni",
  }),
  // Tensioni verticali (v0.2, specifica approvata il 08/12/2026): definizioni AGI 1977, pp. 93 e 95.
  sigma_v0: voce("sigma_v0", "Tensione verticale totale σv0", "documentata", "calcolabile", {
    fonte: "AGI 1977, Simboli e definizioni, p. 93", unita: "kPa", inclusione_documenti_ufficiali: "si" }),
  u0: voce("u0", "Pressione neutra idrostatica u0", "documentata", "calcolabile", {
    fonte: "AGI 1977, Simboli e definizioni, p. 95 (h = u/γw + z)", unita: "kPa", inclusione_documenti_ufficiali: "si" }),
  sigma_v0_eff: voce("sigma_v0_eff", "Tensione verticale efficace σ′v0", "documentata", "calcolabile", {
    fonte: "AGI 1977, Simboli e definizioni, p. 93 (σ′ = σ − u)", unita: "kPa", inclusione_documenti_ufficiali: "si" }),
  // C_N (v0.3, specifica approvata il 09/12/2026): Youd & Idriss 2001, p. 300, eq. 9 (da Liao & Whitman 1986a); non applicato a N.
  C_N: voce("C_N", "Fattore di normalizzazione C_N per la tensione verticale efficace", "bozza", "calcolabile", {
    fonte: "Youd & Idriss 2001, J. Geotech. Geoenviron. Eng. 127(4), p. 300, eq. 9 (da Liao & Whitman 1986a)", unita: "–",
    inclusione_documenti_ufficiali: "no", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_e_test_interni",
  }),
  N60: voce("N60", "N60", "in_verifica", "disabilitata"),
  N1_60: voce("N1_60", "(N1)60", "in_verifica", "disabilitata"),
  Nr: voce("Nr", "Nr: colpi del rivestimento (dato grezzo, nessun calcolo)", "in_verifica", "disabilitata"),
  // β (v0.2, specifica approvata il 08/12/2026): EN ISO 22476-2, All. E, eq. E.3, m′ = 0; SPT di riferimento AGI 1977, §8.1.
  beta: voce("beta", "Coefficiente β di normalizzazione energetica DP/SPT", "bozza", "calcolabile", {
    fonte: "EN ISO 22476-2, Allegato E, eq. E.3 (m′ = 0); AGI 1977, §8.1", unita: "–",
    inclusione_documenti_ufficiali: "no", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_e_test_interni",
  }),
  // N_SPT,eq (v0.2, specifica approvata il 08/12/2026): β · N, energia teorica, non N60. Limite d'uso AGI 1977, §8.2.1.
  N_SPT_eq: voce("N_SPT_eq", "N_SPT,eq dichiarato da β (energia teorica)", "bozza", "calcolabile", {
    fonte: "EN ISO 22476-2, Allegato E, eq. E.3 (m′ = 0); AGI 1977, §8.1 e §8.2.1", unita: "colpi/0,30 m",
    inclusione_documenti_ufficiali: "no", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_e_test_interni",
  }),
  // N60,E (v0.3, specifica approvata il 09/12/2026): N_SPT,eq · E_R / 60, sola correzione energetica; E_R dichiarato.
  N60_E: voce("N60_E", "N60,E – N normalizzato all'energia, sola correzione energetica", "bozza", "calcolabile", {
    fonte: "Skempton 1986, Géotechnique 36(3), p. 430, eq. (8); ER_r ≤ 1 da eq. (6)–(7), p. 426", unita: "colpi",
    inclusione_documenti_ufficiali: "no", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_e_test_interni",
  }),
  // (N1)60,E (v0.3, specifica approvata il 09/12/2026): C_N · N60,E; non è (N1)60 (senza C_B, C_S, C_R).
  N1_60_E: voce("N1_60_E", "(N1)60,E – sola correzione energetica, normalizzato a 100 kPa", "bozza", "calcolabile", {
    fonte: "Skempton 1986, Géotechnique 36(3), p. 443, eq. (18); N60,E da eq. (8), p. 430; C_N da Youd & Idriss 2001, p. 300, eq. 9",
    unita: "colpi", inclusione_documenti_ufficiali: "no", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_e_test_interni",
  }),
  // Dr (v0.4, specifica approvata il 10/12/2026): √[(N1)60,E / 60]; correlazione SPT estesa alla DP per analogia,
  // (N1)60,E come ingresso per convenzione di modello; fuori da 0,35–0,85 e da 50–250 kPa: avviso, valore calcolato.
  I_D: voce("I_D", "Densità relativa Dr da (N1)60,E (Skempton 1986)", "bozza", "calcolabile", {
    fonte: "Skempton 1986, Géotechnique 36(3), p. 444 e p. 446", unita: "%",
    inclusione_documenti_ufficiali: "no", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_e_test_interni",
  }),
  // φ′, c_u ed E′ (v0.4.2, specifica approvata il 10/12/2026, claude/soilsite-v042-km1990-specifica.md): da N60,E con
  // Kulhawy & Mayne 1990, EPRI EL-6800, pa = 101,3 kPa (p. 1-7); correlazioni SPT estese alla DP per analogia; avvisi non bloccanti.
  phi: voce("phi", "Angolo di attrito φ′ da N60,E (Kulhawy & Mayne 1990)", "bozza", "calcolabile", {
    fonte: "Kulhawy & Mayne 1990, EPRI EL-6800, eq. 4-11, p. 4-14", unita: "°",
    inclusione_documenti_ufficiali: "no", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_e_test_interni",
  }),
  S_u: voce("S_u", "Resistenza non drenata c_u da N60,E (Kulhawy & Mayne 1990)", "bozza", "calcolabile", {
    fonte: "Kulhawy & Mayne 1990, EPRI EL-6800, eq. 4-59, p. 4-53", unita: "kPa",
    inclusione_documenti_ufficiali: "no", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_e_test_interni",
  }),
  E_ds: voce("E_ds", "Modulo di Young drenato E′ da N60,E (Kulhawy & Mayne 1990)", "bozza", "calcolabile", {
    fonte: "Kulhawy & Mayne 1990, EPRI EL-6800, eq. 5-26a–c, pp. 5-17 e 5-18", unita: "MPa",
    inclusione_documenti_ufficiali: "no", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_e_test_interni",
  }),
  // Modulo edometrico M (eq. 6-13, p. 6-8; f dalla Fig. 6-9 in funzione di PI): rinviato, PI non è nel modello dati.
  moduli: voce("moduli", "Modulo edometrico M (Kulhawy & Mayne 1990, eq. 6-13; rinviato)", "in_verifica", "disabilitata"),
  // CPT a punta meccanica (v0.5.0, specifica approvata il 12/12/2026, claude/soilsite-v050-cpt-specifica.md): archivio di q_c e f_s e R_f;
  // nessuna correlazione. q_c e f_s sono dati forniti dall'operatore (nessuna correzione in app); R_f = f_s / q_c × 100 (ASTM D3441, §3.1.7, ed. 2005).
  qc: voce("qc", "Resistenza alla punta meccanica q_c (dato fornito)", "documentata", "calcolabile", { unita: "kPa", inclusione_documenti_ufficiali: "si" }),
  fs: voce("fs", "Attrito laterale meccanico f_s (dato fornito)", "documentata", "calcolabile", { unita: "kPa", inclusione_documenti_ufficiali: "si" }),
  Rf: voce("Rf", "R_f – rapporto di attrito meccanico, f_s / q_c × 100", "documentata", "calcolabile", {
    fonte: "ASTM D3441, §3.1.7 (ed. 2005)", unita: "%", inclusione_documenti_ufficiali: "si" }),
  Dr_cpt: voce("Dr_cpt", "Densità relativa Dr da CPT meccanica", "in_verifica", "disabilitata"),
  phi_cpt: voce("phi_cpt", "Angolo di attrito φ′ da CPT meccanica", "in_verifica", "disabilitata"),
  // c_u da CPTM (v0.5.2, specifica approvata il 14/12/2026, claude/soilsite-v052-cu-cptm-specifica.md): (q_c − σv0)/N_k con N_k dichiarato per strato.
  Su_cpt: voce("Su_cpt", "Resistenza non drenata c_u da CPT meccanica, (q_c − σv0)/N_k (Kulhawy & Mayne 1990)", "bozza", "calcolabile", {
    fonte: "Kulhawy & Mayne 1990, EPRI EL-6800, eq. 4-61, p. 4-55; N_k: pp. 4-55 e 4-56; cono meccanico: App. B, p. B-4", unita: "kPa",
    inclusione_documenti_ufficiali: "no", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_e_test_interni",
  }),
  E_cpt: voce("E_cpt", "Modulo di Young E′ da CPT meccanica", "in_verifica", "disabilitata"),
  M_cpt: voce("M_cpt", "Modulo edometrico M da CPT meccanica (K&M eq. 6-14 e 5-29; fuori dalla v0.5.0)", "in_verifica", "disabilitata"),
});
export const calcolabile = (id) => CATALOGO[id]?.stato_uso === "calcolabile";
