// Operazioni sulle letture che cambiano lo stato o più righe insieme (motore, senza interfaccia).
// `memoria`: WeakMap lettura → { N?, Nr?, assegnazione? }, legata alla singola lettura (non all'indice),
// valida per la sessione e mai salvata nel file. Regola comune: un dato grezzo non ricordato resta vuoto
// (null), mai 0 inventato; il controllo lo segnala come «da inserire».
const intero = (x) => Number.isInteger(x) && x >= 0;
const voce = (memoria, r) => { let m = memoria.get(r); if (!m) memoria.set(r, (m = {})); return m; };

// B01 – spunta del rivestimento (specifica approvata il 08/12/2026).
// Spunta tolta: Nr = 0 sulle letture valide (regola «senza rivestimento Nr = 0»), valori ricordati.
// Spunta rimessa: ogni lettura valida riprende il proprio Nr, altrimenti vuoto. Letture non valide: Nr null.
export function impostaRivestimento(p, attivo, memoria) {
  if (p.strumento.rivestimento_usato === attivo) return;
  for (const r of p.letture) {
    if (r.stato !== "valida") { r.Nr = null; continue; }
    const m = voce(memoria, r);
    if (attivo) r.Nr = m.Nr ?? null;
    else { if (intero(r.Nr)) m.Nr = r.Nr; else delete m.Nr; r.Nr = 0; }
  }
  p.strumento.rivestimento_usato = attivo;
}

// B02 – cambio di stato di una lettura (specifica approvata il 08/12/2026).
// Uscendo da «valida»: N, Nr (solo con rivestimento) e assegnazione si ricordano, poi null nel modello.
// Tornando a «valida»: N ricordato o vuoto; Nr ricordato o vuoto con rivestimento, 0 senza;
// assegnazione ripristinata solo se lo strato esiste ancora o se era «esclusa».
export function impostaStato(p, r, stato, memoria) {
  if (r.stato === stato) return;
  const riv = p.strumento.rivestimento_usato === true;
  if (r.stato === "valida") {
    const m = voce(memoria, r);
    if (intero(r.N)) m.N = r.N; else delete m.N;
    if (riv) { if (intero(r.Nr)) m.Nr = r.Nr; else delete m.Nr; } // senza rivestimento resta l'Nr ricordato da B01
    m.assegnazione = r.assegnazione ?? null;
    r.N = null; r.Nr = null; r.assegnazione = null;
  } else if (stato === "valida") {
    const m = memoria.get(r) ?? {};
    r.N = m.N ?? null;
    r.Nr = riv ? (m.Nr ?? null) : 0;
    const a = m.assegnazione ?? null;
    r.assegnazione = a === "esclusa" || (a !== null && p.strati.some((s) => s.id === a)) ? a : null;
  }
  r.stato = stato;
}

// B09 – «aggiungi lettura» (specifica approvata il 08/12/2026): riga valida con N vuoto (da inserire),
// Nr vuoto con rivestimento, 0 senza; z proposta = ultima z + passo (0,2 m se il passo non è dichiarato).
export function nuovaLettura(p) {
  const ult = p.letture.at(-1), passo = p.strumento.passo_m ?? 0.2;
  const z = Math.round(((ult ? ult.z_m : 0) + passo) * 1000) / 1000;
  return { z_m: z, N: null, Nr: p.strumento.rivestimento_usato ? null : 0, stato: "valida" };
}
