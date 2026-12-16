// Importazione delle letture CPTM da testo incollato (Excel) o da file CSV/TXT (v0.5.0, specifica 12/12/2026).
// Colonne fisse: z, q_c [, f_s] nell'unità dichiarata della prova; separatori tabulatore o «;»; virgola o punto decimale.
// Nella cella q_c: numero ≥ 0, vuoto = mancante, P = preforo, R = rifiuto. f_s vuota = non inserita. Valori senza correzioni.
// v1.0.2 (audit 4, D3, importazione e coerenza sintattica): con unità kPa, un valore scritto come «1.500» (cifre, punto e
// esattamente tre cifre) è letto con il punto decimale ma segnalato come possibile separatore delle migliaia. Avviso non
// bloccante; nessun controllo di plausibilità geotecnica (nessuna soglia nelle fonti consultate).
import { validaCptm } from "../modello/cptm.js";

const NUMERO = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/;
const MIGLIAIA = /^[1-9]\d{0,2}\.\d{3}$/; // «0.500» resta un decimale (audit 5, M2)
const leggiNum = (s) => (NUMERO.test(s) ? Number(s.replace(",", ".")) : NaN);

export function leggiLettureCptm(testo, prova) {
  const righe = String(testo).replace(/^﻿/, "").split(/\r\n|\r|\n/).map((t, i) => ({ n: i + 1, t })).filter((r) => r.t.trim() !== "");
  const errori = [], avvisi = [];
  let intestazione = false;
  const esito = (letture = []) => ({ letture: errori.length ? [] : letture, errori, avvisi: errori.length ? [] : avvisi, intestazione });
  const migliaia = prova?.strumento?.unita === "kPa";
  if (!righe.length) { errori.push({ riga: null, messaggio: "Nessuna riga da importare." }); return esito(); }
  const sep = righe.some((r) => r.t.includes("\t")) ? "\t" : righe.some((r) => r.t.includes(";")) ? ";" : null;
  if (!sep && righe.some((r) => r.t.includes(",") && Number.isNaN(leggiNum(r.t.trim())))) {
    errori.push({ riga: null, messaggio: "Separatore «,» non accettato (ambiguo con la virgola decimale): salvare il file con «;» oppure incollare da Excel." });
    return esito();
  }
  // v1.0.2 (audit 4, M4): righe con spazi tra i valori e nessun separatore ammesso
  if (!sep && righe.some((r) => /\S\s+\S/.test(r.t.trim()))) {
    errori.push({ riga: null, messaggio: "Separatore non riconosciuto: usare tabulatore o «;»." });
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
    if (migliaia) for (const [nome, cella] of [["q_c", c[1]], ["f_s", f]])
      if (MIGLIAIA.test(cella)) avvisi.push({ riga: n, messaggio: `${nome} «${cella}» letta come ${cella.replace(".", ",")} kPa: possibile separatore delle migliaia, verificare.` });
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
