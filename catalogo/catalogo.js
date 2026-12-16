// Catalogo dei metodi (versione in modello/stampa.js, VERSIONE_CATALOGO): una voce per ogni grandezza che può diventare una colonna del rapporto.
// Regola: nessuna colonna compare se la voce non è `calcolabile`.
// v1.0.4 (scheda approvata il 16/12/2026): le voci verificate passano da «bozza» a «calcolabile_con_avvertenza» (avvertenze di validità
// invariate, ingresso nel rapporto), compresi β e N_SPT,eq: metodo di Pasqualini (1983), Tav. 11.2, p. 82, letto sull'originale, con la SPT
// di riferimento AGI 1977 come parametri. Nessun valore di calcolo cambia.
export const STATI_FONTE = Object.freeze({
  documentata: "documentata",
  calcolabile_con_avvertenza: "calcolabile con avvertenza",
  in_verifica: "in verifica",
});
const voce = (id, parametro, stato_fonte, stato_uso, extra = {}) => ({
  id, parametro, stato_fonte, stato_uso, ...extra,
});
export const CATALOGO = Object.freeze({
  R_pd: voce("R_pd", "Resistenza dinamica alla punta", "calcolabile_con_avvertenza", "calcolabile", {
    fonte: "EN ISO 22476-2:2005, Allegato E (informativo), eq. E.1 ed E.3, p. 26", unita: "MPa",
    inclusione_documenti_ufficiali: "si", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_test_e_rapporto",
  }),
  // Tensioni verticali (v0.2, specifica approvata il 08/12/2026): definizioni AGI 1977, pp. 93 e 95.
  sigma_v0: voce("sigma_v0", "Tensione verticale totale σv0", "documentata", "calcolabile", {
    fonte: "AGI 1977, Simboli e definizioni, p. 93", unita: "kPa", inclusione_documenti_ufficiali: "si" }),
  u0: voce("u0", "Pressione neutra idrostatica u0", "documentata", "calcolabile", {
    fonte: "AGI 1977, Simboli e definizioni, p. 95 (h = u/γw + z)", unita: "kPa", inclusione_documenti_ufficiali: "si" }),
  sigma_v0_eff: voce("sigma_v0_eff", "Tensione verticale efficace σ′v0", "documentata", "calcolabile", {
    fonte: "AGI 1977, Simboli e definizioni, p. 93 (σ′ = σ − u)", unita: "kPa", inclusione_documenti_ufficiali: "si" }),
  // C_N (v0.3, specifica approvata il 09/12/2026): Youd, Idriss et al. 2001, p. 820, eq. 9 (Liao & Whitman 1986a: citazione indiretta); non applicato a N.
  C_N: voce("C_N", "Fattore di normalizzazione C_N per la tensione verticale efficace", "calcolabile_con_avvertenza", "calcolabile", {
    fonte: "Youd, Idriss et al. 2001, J. Geotech. Geoenviron. Eng. 127(10), p. 820, eq. 9 (Liao & Whitman 1986a: citazione indiretta)", unita: "–",
    inclusione_documenti_ufficiali: "no", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_e_test_interni", // passaggio intermedio: non stampato
  }),
  N60: voce("N60", "N60", "in_verifica", "disabilitata"),
  N1_60: voce("N1_60", "(N1)60", "in_verifica", "disabilitata"),
  Nr: voce("Nr", "Nr: colpi del rivestimento (dato grezzo, nessun calcolo)", "in_verifica", "disabilitata"),
  // β (v0.2, specifica approvata il 08/12/2026): EN ISO 22476-2, All. E, eq. E.3, m′ = 0; SPT di riferimento AGI 1977, §8.1.
  beta: voce("beta", "Coefficiente β di normalizzazione energetica DP/SPT", "calcolabile_con_avvertenza", "calcolabile", {
    fonte: "Pasqualini (1983), Standard Penetration Test, XI Ciclo Conferenze di Geotecnica di Torino, Tav. 11.2, nota (**), p. 82; SPT di riferimento AGI 1977, §8.1; stessa forma di EN ISO 22476-2:2005, Allegato E, eq. E.3 (m′ = 0)", unita: "–",
    inclusione_documenti_ufficiali: "si", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_test_e_rapporto",
  }),
  // N_SPT,eq (v0.2, specifica approvata il 08/12/2026): β · N, energia teorica, non N60. Limite d'uso AGI 1977, §8.2.1.
  N_SPT_eq: voce("N_SPT_eq", "N_SPT,eq dichiarato da β (energia teorica)", "calcolabile_con_avvertenza", "calcolabile", {
    fonte: "β di Pasqualini (1983), Tav. 11.2, nota (**), p. 82, limiti pp. 80–81; SPT di riferimento AGI 1977, §8.1; EN ISO 22476-2:2005, Allegato E, eq. E.3 (m′ = 0); AGI 1977, §8.2.1", unita: "colpi/0,30 m",
    inclusione_documenti_ufficiali: "si", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_test_e_rapporto",
  }),
  // N60,E (v0.3, specifica approvata il 09/12/2026): N_SPT,eq · E_R / 60, sola correzione energetica; E_R dichiarato.
  N60_E: voce("N60_E", "N60,E – N normalizzato all'energia, sola correzione energetica", "calcolabile_con_avvertenza", "calcolabile", {
    fonte: "Skempton 1986, Géotechnique 36(3), p. 430, eq. (8); ER_r ≤ 1 da eq. (6)–(7), p. 426", unita: "colpi",
    inclusione_documenti_ufficiali: "no", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_e_test_interni", // passaggio intermedio: non stampato
  }),
  // (N1)60,E (v0.3, specifica approvata il 09/12/2026): C_N · N60,E; non è (N1)60 (senza C_B, C_S, C_R).
  N1_60_E: voce("N1_60_E", "(N1)60,E – sola correzione energetica, normalizzato a 100 kPa", "calcolabile_con_avvertenza", "calcolabile", {
    fonte: "Skempton 1986, Géotechnique 36(3), p. 443, eq. (18); N60,E da eq. (8), p. 430; C_N da Youd, Idriss et al. 2001, p. 820, eq. 9",
    unita: "colpi", inclusione_documenti_ufficiali: "no", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_e_test_interni", // passaggio intermedio: non stampato
  }),
  // Dr (v0.4, specifica approvata il 10/12/2026): √[(N1)60,E / 60]; correlazione SPT estesa alla DP per analogia,
  // (N1)60,E come ingresso per convenzione di modello; fuori da 0,35–0,85 e da 50–250 kPa: avviso, valore calcolato.
  I_D: voce("I_D", "Densità relativa Dr da (N1)60,E (Skempton 1986)", "calcolabile_con_avvertenza", "calcolabile", {
    fonte: "Skempton 1986, Géotechnique 36(3), p. 444 e p. 446", unita: "%",
    inclusione_documenti_ufficiali: "si", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_test_e_rapporto",
  }),
  // φ′, c_u ed E′ (v0.4.2, specifica approvata il 10/12/2026, claude/soilsite-v042-km1990-specifica.md): da N60,E con
  // Kulhawy & Mayne 1990, EPRI EL-6800, pa = 101,3 kPa (p. 1-7); correlazioni SPT estese alla DP per analogia; avvisi non bloccanti.
  phi: voce("phi", "Angolo di attrito φ′ da N60,E (Kulhawy & Mayne 1990)", "calcolabile_con_avvertenza", "calcolabile", {
    fonte: "Kulhawy & Mayne 1990, EPRI EL-6800, eq. 4-11, p. 4-14", unita: "°",
    inclusione_documenti_ufficiali: "si", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_test_e_rapporto",
  }),
  S_u: voce("S_u", "Resistenza non drenata c_u da N60,E (Kulhawy & Mayne 1990)", "calcolabile_con_avvertenza", "calcolabile", {
    fonte: "Kulhawy & Mayne 1990, EPRI EL-6800, eq. 4-59, p. 4-53", unita: "kPa",
    inclusione_documenti_ufficiali: "si", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_test_e_rapporto",
  }),
  E_ds: voce("E_ds", "Modulo di Young drenato E′ da N60,E (Kulhawy & Mayne 1990)", "calcolabile_con_avvertenza", "calcolabile", {
    fonte: "Kulhawy & Mayne 1990, EPRI EL-6800, eq. 5-26a–c, pp. 5-17 e 5-18", unita: "MPa",
    inclusione_documenti_ufficiali: "si", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_test_e_rapporto",
  }),
  // Modulo edometrico M per la DP (v1.0, scheda approvata il 15/12/2026, B1–B2): f·pa·N60,E, f dalla Fig. 6-9 con PI dello strato (15–65).
  moduli: voce("moduli", "Modulo edometrico M da N60,E e PI (Kulhawy & Mayne 1990)", "calcolabile_con_avvertenza", "calcolabile", {
    fonte: "Kulhawy & Mayne 1990, EPRI EL-6800, eq. 6-13, p. 6-8; f dalla Fig. 6-9, p. 6-9", unita: "MPa",
    nota_f: "valori letti dalla Fig. 6-9, precisione ±0,05 (±0,1 vicino a PI 15); punti a PI 30, 40, 45 e 55 interpolati perché i dati coprono la curva; campo 15–65, senza estrapolazione",
    inclusione_documenti_ufficiali: "si", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_test_e_rapporto",
  }),
  // CPT a punta meccanica (v0.5.0, specifica approvata il 12/12/2026, claude/soilsite-v050-cpt-specifica.md): archivio di q_c e f_s e R_f;
  // nessuna correlazione. q_c e f_s sono dati forniti dall'operatore (nessuna correzione in app); R_f = f_s / q_c × 100 (ASTM D3441-98, §3.1.7).
  qc: voce("qc", "Resistenza alla punta meccanica q_c (dato fornito)", "documentata", "calcolabile", { unita: "kPa", inclusione_documenti_ufficiali: "si" }),
  fs: voce("fs", "Attrito laterale meccanico f_s (dato fornito)", "documentata", "calcolabile", { unita: "kPa", inclusione_documenti_ufficiali: "si" }),
  Rf: voce("Rf", "R_f – rapporto di attrito meccanico, f_s / q_c × 100", "documentata", "calcolabile", {
    fonte: "ASTM D3441-98, §3.1.7", unita: "%", inclusione_documenti_ufficiali: "si" }),
  // Dr, φ′ e M da CPTM (v1.0, scheda approvata il 15/12/2026, A1–A5): q_c meccanica → elettrica (Fig. B-5) solo per Dr, φ′ e M delle sabbie.
  Dr_cpt: voce("Dr_cpt", "Densità relativa Dr da CPT meccanica convertita (Kulhawy & Mayne 1990)", "calcolabile_con_avvertenza", "calcolabile", {
    fonte: "Kulhawy & Mayne 1990, EPRI EL-6800, eq. 2-21c, p. 2-33; conversione App. B, Fig. B-5, p. B-5", unita: "%",
    inclusione_documenti_ufficiali: "si", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_test_e_rapporto",
  }),
  phi_cpt: voce("phi_cpt", "Angolo di attrito φ′ da CPT meccanica convertita (Kulhawy & Mayne 1990)", "calcolabile_con_avvertenza", "calcolabile", {
    fonte: "Kulhawy & Mayne 1990, EPRI EL-6800, Fig. 4-17, p. 4-19; conversione App. B, Fig. B-5, p. B-5", unita: "°",
    inclusione_documenti_ufficiali: "si", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_test_e_rapporto",
  }),
  // c_u da CPTM (v0.5.2, specifica approvata il 14/12/2026, claude/soilsite-v052-cu-cptm-specifica.md): (q_c − σv0)/N_k con N_k dichiarato per strato.
  Su_cpt: voce("Su_cpt", "Resistenza non drenata c_u da CPT meccanica, (q_c − σv0)/N_k (Kulhawy & Mayne 1990)", "calcolabile_con_avvertenza", "calcolabile", {
    fonte: "Kulhawy & Mayne 1990, EPRI EL-6800, eq. 4-61, p. 4-55; N_k: pp. 4-55 e 4-56; cono meccanico: App. B, p. B-4", unita: "kPa",
    inclusione_documenti_ufficiali: "si", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_test_e_rapporto",
  }),
  E_cpt: voce("E_cpt", "Modulo di Young E′ da CPT meccanica", "in_verifica", "disabilitata"),
  M_cpt: voce("M_cpt", "Modulo edometrico M da CPT meccanica (Kulhawy & Mayne 1990)", "calcolabile_con_avvertenza", "calcolabile", {
    fonte: "Kulhawy & Mayne 1990, EPRI EL-6800: sabbie eq. 5-29, p. 5-20, α dalla Fig. 5-16, p. 5-21, su q_c convertita; coesivi eq. 6-14, p. 6-9, su q_c meccanica",
    unita: "MPa", inclusione_documenti_ufficiali: "si", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_test_e_rapporto",
  }),
});
export const calcolabile = (id) => CATALOGO[id]?.stato_uso === "calcolabile";
