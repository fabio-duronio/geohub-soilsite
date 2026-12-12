// B03 – bozza locale del lavoro in corso (specifica del 08/12/2026).
// La bozza conserva nel browser la prova anche incompleta o con errori (soli input, come il file),
// con l'ora e l'indicazione se coincide con l'ultimo file salvato o aperto. Non sostituisce il file JSON,
// che resta il documento della prova. Una bozza illeggibile o di struttura diversa si ignora.
import { VERSIONE_SCHEMA, nuovaProva, serializza } from "./prova.js";
import { nuovaProvaCptm, VERSIONE_SCHEMA_CPTM } from "./cptm.js";

export const CHIAVE_BOZZA = "geohub-soilsite:bozza";
const VERSIONE_BOZZA = 1;
const oggetto = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

export const scriviBozza = (p, salvata, ora = new Date()) =>
  JSON.stringify({ versione_bozza: VERSIONE_BOZZA, ora: ora.toISOString(), salvata: salvata === true, prova: p });

export function leggiBozza(testo) {
  let b;
  try { b = JSON.parse(testo); } catch { return null; }
  if (!oggetto(b) || b.versione_bozza !== VERSIONE_BOZZA || !oggetto(b.prova)) return null;
  const p = b.prova;
  const schemaOk = p.tipo_prova === "CPTM" ? p.versione_schema === VERSIONE_SCHEMA_CPTM : p.tipo_prova === undefined && p.versione_schema === VERSIONE_SCHEMA;
  if (!schemaOk || !oggetto(p.strumento) || !oggetto(p.falda)) return null;
  if (!Array.isArray(p.letture) || !p.letture.every(oggetto) || !Array.isArray(p.strati) || !p.strati.every(oggetto)) return null;
  return { prova: p, salvata: b.salvata === true, ora: typeof b.ora === "string" ? b.ora : null };
}

export const eVuota = (p) => serializza(p) === serializza(p?.tipo_prova === "CPTM" ? nuovaProvaCptm() : nuovaProva());
