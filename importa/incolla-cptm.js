// Importazione delle letture CPTM da testo incollato (Excel) o da file CSV/TXT (v0.5.0, specifica 12/12/2026).
// Colonne fisse: z, q_c [, f_s] nell'unità dichiarata della prova; separatori tabulatore o «;»; virgola o punto decimale.
// Nella cella q_c: numero ≥ 0, vuoto = mancante, P = preforo, R = rifiuto. f_s vuota = non inserita. Valori senza correzioni.
import { validaCptm } from "../modello/cptm.js";

const NUMERO = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/;
const leggiNum = (s) => (NUMERO.test(s) ? Number(s.replace(",", ".")) : NaN);

export function leggiLettureCptm(testo, prova) {
  const righe = String(testo).replace(/^﻿/, "").split(/\r\n|\r|\n/).map((t, i) => ({ n: i + 1, t })).filter((r) => r.t.trim() !== "");
  const errori = [];
  let intestazione = false;
  const esito = (letture = []) => ({ letture: errori.length ? [] : letture, errori, intestazione });
  if (!righe.length) { errori.push({ riga: null, messaggio: "Nessuna riga da importare." }); return esito(); }
  const sep = righe.some((r) => r.t.includes("\t")) ? "\t" : righe.some((r) => r.t.includes(";")) ? ";" : null;
  if (!sep && righe.some((r) => r.t.includes(",") && Number.isNaN(leggiNum(r.t.trim())))) {
    errori.push({ riga: null, messaggio: "Separatore «,» non accettato (ambiguo con la virgola decimale): salvare il file con «;» oppure incollare da Excel." });
    return esito();
  }
  const celle = (t) => { const c = (sep ? t.split(sep) : [t]).map((x) => x.trim()); while (c.length > 2 && c.at(-1) === "") c.pop(); return c; };
  if (Number.isNaN(leggiNum(celle(righe[0].t)[0] ?? ""))) { intestazione = true; righe.shift(); }
  if (!righe.length) { errori.push({ riga: null, messaggio: "Nessuna lettura dopo l'intestazione." }); return esito(); }
  const letture = [], origine = [];
  for (const { n, t } of righe) {
    const c = celle(t);
    if (c.length < 2 || c.length > 3) { errori.push({ riga: n, messaggio: `attese 2 o 3 colonne (z, q_c, f_s), trovate ${c.length}` }); continue; }
    const z = leggiNum(c[0]);
    if (!Number.isFinite(z) || z < 0) { errori.push({ riga: n, messaggio: `profondità non valida: «${c[0]}»` }); continue; }
    const q = c[1].toLowerCase(), f = c[2] ?? "";
    const stato = q === "" ? "mancante" : q === "p" || q === "preforo" ? "preforo" : q === "r" || q === "rifiuto" ? "rifiuto" : "valida";
    let qc = null, fs = null;
    if (stato === "valida") {
      qc = leggiNum(c[1]);
      if (!Number.isFinite(qc) || qc < 0) { errori.push({ riga: n, messaggio: `q_c non valida: «${c[1]}» (numero ≥ 0, vuoto, P o R)` }); continue; }
      if (f !== "") { fs = leggiNum(f); if (!Number.isFinite(fs) || fs < 0) { errori.push({ riga: n, messaggio: `f_s non valida: «${f}» (numero ≥ 0 o vuota)` }); continue; } }
    } else if (f !== "") { errori.push({ riga: n, messaggio: `f_s deve essere vuota con stato «${stato}»` }); continue; }
    letture.push({ z_m: z, qc, fs, stato, assegnazione: null });
    origine.push(n);
  }
  const prova2 = { ...structuredClone(prova), letture };
  for (const m of validaCptm(prova2)) {
    const k = /^letture\[(\d+)\]: (.*)$/.exec(m);
    if (k) errori.push({ riga: origine[+k[1]], messaggio: k[2] });
  }
  errori.sort((a, b) => (a.riga ?? 0) - (b.riga ?? 0));
  return esito(letture);
}
