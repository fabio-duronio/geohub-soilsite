// Retini tessiturali per la colonna stratigrafica (specifica approvata il 02/12/2026, claude/soilsite-colonna-specifica.md).
// Fonte: ISPRA – Servizio Geologico d'Italia, Progetto CARG, Quaderno n. 15 (Serie III, v. 1.0/2022), Libreria dei simboli
// («Simboli CARG.xml»), simboli «Strato 18 – Caratteri tessiturali» (§ 11.1.3, p. 126). Scheda: claude/soilsite-retini-carg.md.
// Simbologia / Dati cartografici: ISPRA – Servizio Geologico d'Italia, Progetto CARG. Licenza CC BY 4.0.
// Pagina originale: https://www.isprambiente.gov.it/it/pubblicazioni/periodici-tecnici/i-quaderni-serie-iii-del-sgi/carta-geologica-ditalia-alla-scala-1-50-000-aggiornamento-ed-integrazioni-delle-linee-guida-della-carta-geologica-ditalia-alla-scala-1-50-000-versione-1-0-2022
// Geometria in mm come nella libreria; colore secondo la genesi dello strato (v1.0, modello/genesi.js), nero se non indicata.
// Il riconoscimento dalla natura è una convenzione di visualizzazione, non una classificazione geologica.

export const SIGLE = Object.freeze({ G: "ghiaia", S: "sabbia", L: "limo", A: "argilla", T: "torba", B: "blocchi" });

// Parole intere riconosciute (minuscole, senza accenti): sostantivi e aggettivi del litotipo.
const PAROLE = [
  [/^ghiai(a|e|os[oaei])$/, "G"], [/^sabbi(a|e|os[oaei])$/, "S"], [/^lim(o|i|os[oaei])$/, "L"],
  [/^argill(a|e|os[oaei])$/, "A"], [/^torb(a|e|os[oaei])$/, "T"], [/^blocc(o|hi)$/, "B"],
];

// Marcatori: «vuoto» cerchio con contorno 0,1 mm; «pieno» cerchio pieno; «rett» rettangolo w × h. x lungo la riga, y verso il basso.
const m = (f, w, h, x, y) => ({ f, w, h, x, y });
const riga = (i, off, along, ...marcatori) => ({ i, off, along, marcatori });
export const RETINI = Object.freeze({
  G: { nome: "ghiaia", d: 2, righe: [riga(1, 0, 0, m("vuoto", 0.5, 0.5, 0.5, 1), m("vuoto", 0.5, 0.5, 0, 0))] },
  S: { nome: "sabbia", d: 2, righe: [riga(1, 0, 0, m("pieno", 0.4, 0.4, 0, 0), m("pieno", 0.4, 0.4, 0.5, 1))] },
  L: { nome: "limo", d: 2, righe: [riga(1.3, 0, 0, m("rett", 0.8, 0.1, 0.65, 1), m("rett", 0.8, 0.1, 0, 0))] },
  A: { nome: "argilla", d: 2.2, righe: [riga(2, 0, 0, m("rett", 1.5, 0.1, 1, 1.1), m("rett", 1.5, 0.1, 0, 0))] },
  T: { nome: "torba", d: 4, righe: [riga(2.2, 2, 1.1, m("rett", 0.15, 1.2, 0.45, 0), m("rett", 0.15, 1.2, 0, 0)),
    riga(2.2, 0, 0, m("rett", 0.15, 1.2, 0.45, 0), m("rett", 0.15, 1.2, 0, 0))] },
  B: { nome: "blocchi", svg: "B", larghezza: 9.31, passo_y: 5.5 },
  "GS/SG": { nome: "ghiaia e sabbia", d: 2, righe: [riga(2, 0, 0, m("vuoto", 0.5, 0.5, 0, 1), m("vuoto", 0.5, 0.5, 1, 0), m("pieno", 0.3, 0.3, 1, 1), m("pieno", 0.3, 0.3, 0, 0))] },
  "SL/LS": { nome: "sabbia e limo", d: 2, righe: [riga(1.75, 0, 0, m("rett", 0.75, 0.1, 0, 1), m("rett", 0.75, 0.1, 0.875, 0), m("pieno", 0.3, 0.3, 0.875, 1), m("pieno", 0.3, 0.3, 0, 0))] },
  "SA/AS": { nome: "sabbia e argilla", d: 2, righe: [riga(2.5, 0, 0, m("rett", 1.5, 0.1, 0, 1), m("rett", 1.5, 0.1, 1.25, 0), m("pieno", 0.3, 0.3, 1.25, 1), m("pieno", 0.3, 0.3, 0, 0))] },
  "GL/LG": { nome: "ghiaia e limo", d: 2, righe: [riga(2.6, 0, 0, m("rett", 0.8, 0.1, 0, 1), m("rett", 0.8, 0.1, 1.3, 0), m("vuoto", 0.5, 0.5, 1.3, 1), m("vuoto", 0.5, 0.5, 0, 0))] },
  "GA/AG": { nome: "ghiaia e argilla", d: 2, righe: [riga(3.26, 0, 0, m("rett", 1.5, 0.1, 0, 1), m("rett", 1.5, 0.1, 1.63, 0), m("vuoto", 0.5, 0.5, 1.63, 1), m("vuoto", 0.5, 0.5, 0, 0))] },
  "LA/AL": { nome: "limo e argilla", d: 2.2, righe: [riga(4, 0, 0.8, m("rett", 0.8, 0.1, 0, 1.1), m("rett", 1.5, 0.1, 2, 1.1)),
    riga(4, 0, 0, m("rett", 0.8, 0.1, 2, 0), m("rett", 1.5, 0.1, 0, 0))] },
  "LT/TL": { nome: "limo e torba", d: 4, righe: [riga(3.6, 0, 0, m("rett", 0.8, 0.1, 0.1, 2), m("rett", 0.8, 0.1, 2, 0)),
    riga(3.6, 2, 1.8, m("rett", 0.15, 1.2, 0.45, 0), m("rett", 0.15, 1.2, 0, 0)), riga(3.6, 0, 0, m("rett", 0.15, 1.2, 0.45, 0), m("rett", 0.15, 1.2, 0, 0))] },
  "AT/TA": { nome: "argilla e torba", d: 4, righe: [riga(3.6, 0, 0, m("rett", 1.5, 0.1, 0.1, 2), m("rett", 1.5, 0.1, 2, 0)),
    riga(3.6, 2, 1.8, m("rett", 0.15, 1.2, 0.45, 0), m("rett", 0.15, 1.2, 0, 0)), riga(3.6, 0, 0, m("rett", 0.15, 1.2, 0.45, 0), m("rett", 0.15, 1.2, 0, 0))] },
  "AB/BA": { nome: "argilla e blocchi", svg: "AB", larghezza: 20 },
  "BG/GB": { nome: "blocchi e ghiaia", svg: "BG", larghezza: 20 },
});
// Combinazioni di due sigle → retino (ordine indifferente, come nella libreria).
const COPPIE = new Map(Object.keys(RETINI).filter((k) => k.includes("/")).map((k) => [[...k.slice(0, 2)].sort().join(""), k]));

const normalizza = (t) => String(t ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Natura (testo libero) → componenti riconosciute nell'ordine del testo e retino CARG, oppure il motivo del mancato riconoscimento. */
export function riconosciNatura(natura) {
  const componenti = [];
  for (const parola of normalizza(natura).split(/[^a-z]+/)) {
    const k = PAROLE.find(([re]) => re.test(parola))?.[1];
    if (k && !componenti.includes(k)) componenti.push(k);
  }
  if (!componenti.length) return { componenti, retino: null, motivo: "nessuna parola riconosciuta" };
  if (componenti.length > 2) return { componenti, retino: null, motivo: "più di due componenti" };
  const id = componenti.length === 1 ? componenti[0] : COPPIE.get([...componenti].sort().join(""));
  if (!id) return { componenti, retino: null, motivo: "combinazione non prevista nella libreria CARG" };
  return { componenti, retino: { id, nome: RETINI[id].nome }, motivo: null };
}

// Scelta del retino per strato (v0.5.1, campo facoltativo `retino_carg` del file): assente o null = automatico dalla natura;
// «nessuno» = fascia bianca senza avviso; una sigla di RETINI = retino scelto dal geologo, che prevale sulla natura.
export const RETINO_NESSUNO = "nessuno";
export const SCELTE_RETINO = Object.freeze([...Object.keys(RETINI), RETINO_NESSUNO]);
export const sceltaRetinoValida = (v) => v === undefined || v === null || SCELTE_RETINO.includes(v);

/** Retino di uno strato: { retino, motivo, origine } con origine «scelto», «nessuno» o «natura» (riconoscimento automatico). */
export function retinoStrato(s) {
  const v = s?.retino_carg;
  if (v === RETINO_NESSUNO) return { retino: null, motivo: null, origine: "nessuno" };
  if (v && Object.hasOwn(RETINI, v)) return { retino: { id: v, nome: RETINI[v].nome }, motivo: null, origine: "scelto" };
  const r = riconosciNatura(s?.natura);
  return { retino: r.retino, motivo: r.motivo, origine: "natura" };
}
