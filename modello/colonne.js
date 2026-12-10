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
  { id: "C_N", etichetta: "C_N (bozza)", tipo: "derivata", voce: "C_N", dettaglio: true },
  { id: "R_pd", etichetta: "R_pd", tipo: "derivata", voce: "R_pd" },
  { id: "N_SPT_eq", etichetta: "N_SPT,eq", tipo: "derivata", voce: "N_SPT_eq", dettaglio: true },
  { id: "N60_E", etichetta: "N60,E (bozza)", tipo: "derivata", voce: "N60_E", dettaglio: true },
  { id: "N1_60_E", etichetta: "(N1)60,E (bozza)", tipo: "derivata", voce: "N1_60_E" },
  { id: "I_D", etichetta: "Dr (%, bozza)", tipo: "parametro", voce: "I_D" },
  { id: "phi", etichetta: "φ′ (°, bozza)", tipo: "parametro", voce: "phi" },
  { id: "S_u", etichetta: "c_u (kPa, bozza)", tipo: "parametro", voce: "S_u" },
  { id: "E_ds", etichetta: "E′ (MPa, bozza)", tipo: "parametro", voce: "E_ds" },
  { id: "moduli", etichetta: "M (modulo edometrico)", tipo: "parametro", voce: "moduli" },
]);
// Nr è un dato grezzo: compare solo se l'utente dichiara l'uso del rivestimento; non è calcolabile.
export const colonneVisibili = (prova) => COLONNE.filter((c) =>
  c.tipo === "misura" || (c.tipo === "grezzo_condizionale" ? prova?.strumento?.rivestimento_usato === true : calcolabile(c.voce)));
// Vista principale (v0.4, specifica approvata il 10/12/2026): le voci con `dettaglio` restano calcolabili ma compaiono
// solo nel dettaglio della cella di (N1)60,E, non come colonne della tabella delle letture.
export const colonnePrincipali = (prova) => colonneVisibili(prova).filter((c) => !c.dettaglio);
