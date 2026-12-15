// Colonna stratigrafica (specifica approvata il 02/12/2026). Solo dati: strati, natura, retino scelto (v0.5.1) e falda già presenti nel modello;
// nulla salvato da qui. Una fascia per ogni strato completo; lacune senza fascia.
// Retini: Simbologia / Dati cartografici: ISPRA – Servizio Geologico d'Italia, Progetto CARG. Licenza CC BY 4.0. Attribuzione in DICHIARAZIONE_RETINI (decisione del 03/12/2026), a schermo e in stampa, con l'URL originale.
import { retinoStrato } from "./retini.js";
import { coloreRetino, ETICHETTE_GENESI, NERO } from "./genesi.js";

const num = (x) => typeof x === "number" && Number.isFinite(x);
export const URL_CARG = "https://www.isprambiente.gov.it/it/pubblicazioni/periodici-tecnici/i-quaderni-serie-iii-del-sgi/carta-geologica-ditalia-alla-scala-1-50-000-aggiornamento-ed-integrazioni-delle-linee-guida-della-carta-geologica-ditalia-alla-scala-1-50-000-versione-1-0-2022";
export const DICHIARAZIONE_RETINI = "Retini tessiturali – Simbologia / Dati cartografici: ISPRA – Servizio Geologico d'Italia, Progetto CARG " +
  `(Libreria dei simboli, Quaderno 15, Strato 18), licenza CC BY 4.0, ${URL_CARG}. ` +
  "Retino scelto per lo strato o riconosciuto in automatico dalla natura: convenzione di visualizzazione, non classificazione geologica. " +
  "Colori CARG secondo la genesi indicata dal geologo per lo strato (v1.0); nero se la genesi non è indicata o se la libreria non colora quella combinazione.";

export function datiColonna(p) {
  const fasce = (p.strati ?? []).filter((s) => num(s.z_da_m) && num(s.z_a_m) && s.z_a_m > s.z_da_m)
    .sort((a, b) => a.z_da_m - b.z_da_m)
    .map((s) => {
      const r = retinoStrato(s), c = coloreRetino(r.retino?.id, s.genesi);
      return { id: s.id, z_da: s.z_da_m, z_a: s.z_a_m, natura: s.natura ?? "", etichetta: `${s.id}${s.natura ? " – " + s.natura : ""}`, retino: r.retino, motivo: r.motivo, origine: r.origine,
        genesi: s.genesi ?? null, colore: c.colore, colore_mancante: c.mancante };
    });
  const limiti = [...new Set(fasce.flatMap((f) => [f.z_da, f.z_a]))].sort((a, b) => a - b);
  const legenda = [];
  // una voce per coppia retino × colore (v1.0): la genesi entra nel testo; combinazione non colorata nella libreria segnalata
  for (const f of fasce) if (f.retino && !legenda.some((v) => v.retino === f.retino.id && v.colore === f.colore)) legenda.push({ retino: f.retino.id, colore: f.colore,
    testo: `${f.retino.id} – ${f.retino.nome}` + (f.genesi ? `, ${ETICHETTE_GENESI[f.genesi]}` + (f.colore_mancante ? " (combinazione non colorata nella libreria CARG: nero)" : "") : "") });
  if (fasce.some((f) => !f.retino && f.origine === "natura")) legenda.push({ retino: null, colore: NERO, testo: "non riconosciuto" });
  if (fasce.some((f) => f.origine === "nessuno")) legenda.push({ retino: null, colore: NERO, testo: "nessun retino (scelta)" });
  // avviso solo per il riconoscimento automatico non riuscito; la scelta esplicita (retino o «nessuno») non ne genera
  const avvisi = fasce.filter((f) => !f.retino && f.origine === "natura").map((f) => `Strato ${f.id}: natura «${f.natura}» non associata a un retino CARG (${f.motivo}); fascia bianca (si può scegliere il retino nella tabella degli strati).`);
  const q = p.falda?.quota_m;
  return { fasce, limiti, falda: num(q) ? { quota: q } : null, legenda, avvisi };
}
