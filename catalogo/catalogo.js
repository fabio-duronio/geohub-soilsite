// Catalogo minimo v0.1: una voce per ogni grandezza che può diventare una colonna del rapporto.
// Regola: nessuna colonna compare se la voce non è `calcolabile`.
const voce = (id, parametro, stato_fonte, stato_uso, extra = {}) => ({
  id, parametro, stato_fonte, stato_uso, ...extra,
});
export const CATALOGO = Object.freeze({
  R_pd: voce("R_pd", "Resistenza dinamica alla punta", "bozza", "calcolabile", {
    inclusione_documenti_ufficiali: "no", derivazioni_automatiche: "nessuna",
    avvertenza_obbligatoria: "si", visibilita: "interfaccia_e_test_interni",
  }),
  N60: voce("N60", "N60", "in_verifica", "disabilitata"),
  N1_60: voce("N1_60", "(N1)60", "in_verifica", "disabilitata"),
  Nr: voce("Nr", "Nr: colpi del rivestimento (dato grezzo, nessun calcolo)", "in_verifica", "disabilitata"),
  beta: voce("beta", "Coefficiente β", "in_verifica", "disabilitata"),
  N_SPT_eq: voce("N_SPT_eq", "N_SPT,eq", "in_verifica", "disabilitata"),
  I_D: voce("I_D", "Densità relativa I_D", "in_verifica", "disabilitata"),
  phi: voce("phi", "Angolo di attrito φ′", "in_verifica", "disabilitata"),
  S_u: voce("S_u", "Resistenza non drenata S_u", "in_verifica", "disabilitata"),
  moduli: voce("moduli", "Moduli di deformabilità", "in_verifica", "disabilitata"),
});
export const calcolabile = (id) => CATALOGO[id]?.stato_uso === "calcolabile";
