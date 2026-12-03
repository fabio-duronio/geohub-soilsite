// Statistiche descrittive di N grezzo per strato (specifica approvata il 02/12/2026). Nessuna interfaccia.
// Entrano solo le letture valide con assegnazione «assegnata» o «scelta» (modello/strati.js).
// Definizioni: media aritmetica; mediana (n pari: media dei due valori centrali); deviazione standard
// campionaria con divisore n − 1. Fonte proposta [DA VERIFICARE sul testo, non citare nei documenti]:
// NIST/SEMATECH e-Handbook of Statistical Methods, §1.3.5.1 e §1.3.5.6.
// Nessun risultato si salva: le statistiche si ricalcolano a ogni modifica.
import { assegnaLetture } from "./strati.js";
import { SOGLIE_PREDEFINITE } from "./prova.js";
export { SOGLIE_PREDEFINITE };

const num = (x) => typeof x === "number" && Number.isFinite(x);

export function calcolaDescrittive(valori) {
  const n = valori.length;
  if (!n) return { n: 0, media: null, mediana: null, s: null, min: null, max: null };
  const o = [...valori].sort((a, b) => a - b);
  const media = o.reduce((t, x) => t + x, 0) / n;
  const mediana = n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2;
  const s = n < 2 ? null : Math.sqrt(o.reduce((t, x) => t + (x - media) ** 2, 0) / (n - 1));
  return { n, media, mediana, s, min: o[0], max: o[n - 1] };
}

/** Istogramma di N: classi di ampiezza 1 se max ≤ 30, altrimenti di ampiezza 5 (dichiarata, mai implicita). */
export function istogramma(valori) {
  if (!valori.length) return null;
  const min = Math.min(...valori), max = Math.max(...valori);
  const ampiezza = max <= 30 ? 1 : 5;
  const classi = [];
  for (let da = Math.floor(min / ampiezza) * ampiezza; da <= max; da += ampiezza)
    classi.push({ da, a: da + ampiezza - 1, conteggio: valori.filter((v) => v >= da && v <= da + ampiezza - 1).length });
  return { ampiezza, classi };
}

const soglieDi = (p) => p.impostazioni_statistiche ?? SOGLIE_PREDEFINITE;
function avvisoNumero(n, soglie) {
  if (n === 0) return "nessuna lettura assegnata";
  if (n < soglie.soglia_poco_rappresentative) return "statistiche poco rappresentative";
  if (n < soglie.soglia_limitato) return "numero di letture limitato";
  return null;
}

export function statisticheStrati(p) {
  const soglie = soglieDi(p);
  const { righe } = assegnaLetture(p);
  const esclusioni = { a_cavallo: 0, esclusa: 0, non_assegnata: 0, preforo: 0, rifiuto: 0, mancante: 0 };
  const perStrato = new Map();
  righe.forEach((riga, i) => {
    const r = p.letture[i];
    if (r.stato !== "valida") { esclusioni[r.stato]++; return; }
    if (riga.stato_assegnazione === "assegnata" || riga.stato_assegnazione === "scelta") {
      if (!perStrato.has(riga.strato)) perStrato.set(riga.strato, []);
      perStrato.get(riga.strato).push(r.N);
    } else esclusioni[riga.stato_assegnazione]++;
  });
  const strati = (p.strati ?? []).filter((s) => num(s.z_da_m) && num(s.z_a_m) && s.z_a_m > s.z_da_m)
    .sort((a, b) => a.z_da_m - b.z_da_m)
    .map((s) => {
      const valori = perStrato.get(s.id) ?? [];
      const d = calcolaDescrittive(valori);
      return { id: s.id, z_da_m: s.z_da_m, z_a_m: s.z_a_m, natura: s.natura, valori, ...d,
        avviso: avvisoNumero(d.n, soglie), istogramma: istogramma(valori) };
    });
  return { strati, esclusioni, soglie };
}

// R_pd per strato (specifica approvata il 02/12/2026): prima R_pd per lettura, poi le statistiche («correla →
// aggrega»); mai R_pd da un N medio. Stesse definizioni e stesse soglie di N; nessun istogramma. Valori in MPa.
// Ogni riga è contata una volta: stato non valido, poi assegnazione, poi motivo di non calcolo di R_pd.
import { rpdLetture } from "../moduli/rpd.js";
export function statisticheRpdStrati(p) {
  const soglie = soglieDi(p);
  const { righe: ass } = assegnaLetture(p);
  const { righe: rpd } = rpdLetture(p);
  const esclusioni = { a_cavallo: 0, esclusa: 0, non_assegnata: 0, preforo: 0, rifiuto: 0, mancante: 0, N0: 0, passo: 0, dati: 0, tratto: 0 };
  const perStrato = new Map(), N0 = new Map();
  rpd.forEach((x, i) => {
    const r = p.letture[i], a = ass[i];
    if (r.stato !== "valida") { esclusioni[r.stato]++; return; }
    if (a.stato_assegnazione !== "assegnata" && a.stato_assegnazione !== "scelta") { esclusioni[a.stato_assegnazione]++; return; }
    if (x.codice !== "calcolata") {
      esclusioni[x.codice]++;
      if (x.codice === "N0") N0.set(a.strato, (N0.get(a.strato) ?? 0) + 1);
      return;
    }
    if (!perStrato.has(a.strato)) perStrato.set(a.strato, []);
    perStrato.get(a.strato).push(x.qd / 1e6);
  });
  const strati = (p.strati ?? []).filter((s) => num(s.z_da_m) && num(s.z_a_m) && s.z_a_m > s.z_da_m)
    .sort((a, b) => a.z_da_m - b.z_da_m)
    .map((s) => {
      const valori = perStrato.get(s.id) ?? [], d = calcolaDescrittive(valori), k = N0.get(s.id) ?? 0;
      return { id: s.id, z_da_m: s.z_da_m, z_a_m: s.z_a_m, natura: s.natura, valori, ...d, avviso: avvisoNumero(d.n, soglie), n_N0: k,
        avviso_N0: k ? `${k === 1 ? "1 lettura" : k + " letture"} con N = 0 senza R_pd: la media non rappresenta i livelli senza resistenza` : null };
    });
  return { strati, esclusioni, soglie };
}
