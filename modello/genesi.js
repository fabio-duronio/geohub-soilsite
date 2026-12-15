// Genesi del deposito e colore dei retini CARG (v1.0, scheda approvata il 15/12/2026, C1–C2).
// Fonte: ISPRA – Servizio Geologico d'Italia, Progetto CARG, Libreria dei simboli («Simboli CARG.xml», Quaderno 15, Strato 18,
// «Caratteri tessiturali»): ogni simbolo esiste in varianti per genesi, con il colore dei marcatori indicato qui sotto (RGB letti nel file).
// Anche i simboli con blocchi (B, AB/BA, BG/GB) sono colorati per genesi nel disegno SVG incorporato (fluviale, lacustre, marino;
// nessuna variante eolica), verificato sul file dopo l'audit del 15/12/2026.
// Campo facoltativo dello strato `genesi`: assente = «non indicata», retino in nero (file precedenti invariati).
// Simbologia / Dati cartografici: ISPRA – Servizio Geologico d'Italia, Progetto CARG. Licenza CC BY 4.0.
export const GENESI = Object.freeze(["fluviale", "lacustre", "marino", "eolico"]);
export const ETICHETTE_GENESI = Object.freeze({
  fluviale: "fluviale-fluvioglaciale", lacustre: "lacustre-palustre", marino: "marino", eolico: "eolico" });
export const COLORI_GENESI = Object.freeze({ fluviale: "rgb(0,130,202)", lacustre: "rgb(0,168,135)", marino: "rgb(0,159,227)", eolico: "rgb(155,95,23)" });
// Combinazioni retino × genesi colorate nella libreria (le altre restano in nero, segnalate in legenda).
const BASE = ["G", "S", "L", "A", "GS/SG", "SL/LS", "SA/AS", "GL/LG", "GA/AG", "LA/AL", "B", "AB/BA", "BG/GB"];
export const DISPONIBILI = Object.freeze({
  fluviale: Object.freeze(BASE), marino: Object.freeze(BASE),
  lacustre: Object.freeze([...BASE, "T", "LT/TL", "AT/TA"]),
  eolico: Object.freeze(["G", "S", "L", "GS/SG", "SL/LS"]),
});
export const NERO = "#000000";
export const genesiValida = (g) => g === undefined || g === null || GENESI.includes(g);

/** Colore del retino per la genesi dello strato: { colore, mancante } (mancante = genesi indicata ma combinazione non colorata nella libreria). */
export function coloreRetino(idRetino, genesi) {
  if (!GENESI.includes(genesi) || !idRetino) return { colore: NERO, mancante: false };
  return DISPONIBILI[genesi].includes(idRetino) ? { colore: COLORI_GENESI[genesi], mancante: false } : { colore: NERO, mancante: true };
}
