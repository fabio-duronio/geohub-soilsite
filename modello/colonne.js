// Colonne del rapporto finale (v0.3). Le colonne di misura sono sempre presenti;
// le colonne derivate compaiono solo se la voce del catalogo è `calcolabile`.
import { calcolabile } from "../catalogo/catalogo.js";
export const COLONNE = Object.freeze([
  { id: "z", etichetta: "Profondità (m)", tipo: "misura" },
  { id: "N", etichetta: "N (colpi)", tipo: "misura" },
  { id: "N60", etichetta: "N60", tipo: "derivata", voce: "N60" },
  { id: "N1_60", etichetta: "(N1)60", tipo: "derivata", voce: "N1_60" },
  { id: "Nr", etichetta: "Nr (rivestimento)", tipo: "grezzo_condizionale" },
  { id: "sigma_v0", etichetta: "σv0 (kPa)", tipo: "derivata", voce: "sigma_v0" },
  { id: "u0", etichetta: "u0 (kPa)", tipo: "derivata", voce: "u0" },
  { id: "sigma_v0_eff", etichetta: "σ′v0 (kPa)", tipo: "derivata", voce: "sigma_v0_eff" },
  { id: "C_N", etichetta: "C_N (bozza)", tipo: "derivata", voce: "C_N" },
  { id: "R_pd", etichetta: "R_pd", tipo: "derivata", voce: "R_pd" },
  { id: "N_SPT_eq", etichetta: "N_SPT,eq", tipo: "derivata", voce: "N_SPT_eq" },
  { id: "N60_E", etichetta: "N60,E (bozza)", tipo: "derivata", voce: "N60_E" },
  { id: "N1_60_E", etichetta: "(N1)60,E (bozza)", tipo: "derivata", voce: "N1_60_E" },
  { id: "I_D", etichetta: "I_D", tipo: "parametro", voce: "I_D" },
  { id: "phi", etichetta: "φ′", tipo: "parametro", voce: "phi" },
  { id: "S_u", etichetta: "S_u", tipo: "parametro", voce: "S_u" },
  { id: "moduli", etichetta: "Moduli", tipo: "parametro", voce: "moduli" },
]);
// Nr è un dato grezzo: compare solo se l'utente dichiara l'uso del rivestimento; non è calcolabile.
export const colonneVisibili = (prova) => COLONNE.filter((c) =>
  c.tipo === "misura" || (c.tipo === "grezzo_condizionale" ? prova?.strumento?.rivestimento_usato === true : calcolabile(c.voce)));
