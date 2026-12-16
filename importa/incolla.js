// Importazione delle letture da testo incollato (Excel) o da file CSV/TXT.
// Specifica approvata il 02/12/2026: separatori tabulatore o «;»; virgola o punto decimale;
// colonne fisse z, N [, Nr solo con rivestimento]; stato dalla cella N; valori senza correzioni.
// Nessuna interfaccia: restituisce letture ed errori con il numero di riga del testo.
import { valida } from "../modello/prova.js";

const NUMERO = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/;
const leggiNum = (s) => (NUMERO.test(s) ? Number(s.replace(",", ".")) : NaN);
const INTERO = /^\d+$/;

function statoDaCella(c) {
  const t = c.toLowerCase();
  if (t === "") return "mancante";
  if (t === "p" || t === "preforo") return "preforo";
  if (t === "r" || t === "rifiuto") return "rifiuto";
  if (INTERO.test(c)) return "valida";
  return null;
}

/** testo: contenuto incollato o del file; prova: per sapere se è dichiarato il rivestimento. */
export function leggiLetture(testo, prova) {
  const riv = prova?.strumento?.rivestimento_usato === true;
  const attese = riv ? 3 : 2;
  const righe = String(testo).replace(/^\uFEFF/, "").split(/\r\n|\r|\n/)
    .map((t, i) => ({ n: i + 1, t })).filter((r) => r.t.trim() !== "");
  const errori = [];
  const esito = (letture = []) => ({ letture: errori.length ? [] : letture, errori, intestazione });
  let intestazione = false;

  if (!righe.length) { errori.push({ riga: null, messaggio: "Nessuna riga da importare." }); return esito(); }
  const sep = righe.some((r) => r.t.includes("\t")) ? "\t" : righe.some((r) => r.t.includes(";")) ? ";" : null;
  // «0,3» da solo è un numero con virgola decimale; «0.2,3» o «z,N» indicano il separatore «,»
  if (!sep && righe.some((r) => r.t.includes(",") && Number.isNaN(leggiNum(r.t.trim())))) {
    errori.push({ riga: null, messaggio: "Separatore «,» non accettato (ambiguo con la virgola decimale): salvare il file con «;» oppure incollare da Excel." });
    return esito();
  }
  // v1.0.2 (audit 4, M4): righe con spazi tra i valori e nessun separatore ammesso
  if (!sep && righe.some((r) => /\S\s+\S/.test(r.t.trim()))) {
    errori.push({ riga: null, messaggio: "Separatore non riconosciuto: usare tabulatore o «;»." });
    return esito();
  }
  const celle = (t) => {
    const c = (sep ? t.split(sep) : [t]).map((x) => x.trim());
    while (c.length > attese && c.at(-1) === "") c.pop(); // celle vuote in coda
    return c;
  };
  if (Number.isNaN(leggiNum(celle(righe[0].t)[0] ?? ""))) { intestazione = true; righe.shift(); }
  if (!righe.length) { errori.push({ riga: null, messaggio: "Nessuna lettura dopo l'intestazione." }); return esito(); }

  const letture = [], origine = [];
  for (const { n, t } of righe) {
    const c = celle(t);
    if (c.length !== attese) {
      errori.push({ riga: n, messaggio: `attese ${attese} colonne (${riv ? "z, N, Nr" : "z, N"}), trovate ${c.length}` });
      continue;
    }
    const z = leggiNum(c[0]);
    if (!Number.isFinite(z) || z < 0) { errori.push({ riga: n, messaggio: `profondità non valida: «${c[0]}»` }); continue; }
    const stato = statoDaCella(c[1]);
    if (!stato) { errori.push({ riga: n, messaggio: `N non valido: «${c[1]}» (intero ≥ 0, vuoto, P o R)` }); continue; }
    let Nr = stato === "valida" ? 0 : null;
    if (riv) {
      if (stato === "valida") {
        if (!INTERO.test(c[2])) { errori.push({ riga: n, messaggio: `Nr mancante o non valido: «${c[2]}» (intero ≥ 0)` }); continue; }
        Nr = Number(c[2]);
      } else if (c[2] !== "" && c[2] !== "0") { errori.push({ riga: n, messaggio: `Nr deve essere vuoto con stato «${stato}»` }); continue; }
    }
    letture.push({ z_m: z, N: stato === "valida" ? Number(c[1]) : null, Nr, stato });
    origine.push(n);
  }
  // controlli del modello (profondità crescenti ecc.), riportati al numero di riga del testo
  const prova2 = { ...structuredClone(prova), letture };
  for (const m of valida(prova2)) {
    const k = /^letture\[(\d+)\]: (.*)$/.exec(m);
    if (k) errori.push({ riga: origine[+k[1]], messaggio: k[2] });
  }
  errori.sort((a, b) => (a.riga ?? 0) - (b.riga ?? 0));
  return esito(letture);
}
