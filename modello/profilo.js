// Profilo N/profondità a gradini (specifica approvata il 02/12/2026). Nessuna interfaccia, nessun dato salvato.
// Ogni lettura valida con tratto definito è un gradino: N costante dall'inizio del tratto a z (tratto unico, modello/strati.js).
// Dopo un rifiuto o una mancante il gradino non è contiguo al precedente: nessun raccordo, vuoto nel profilo.
// Nessuna interpolazione e nessuna normalizzazione di N a 10 o 20 cm. N è dato grezzo: tutte le letture valide
// compaiono, lo stile dice se entrano nelle statistiche. Nr non entra nel grafico.
import { assegnaLetture } from "./strati.js";

const EPS = 1e-9;
const num = (x) => typeof x === "number" && Number.isFinite(x);
const STILE = { assegnata: "statistiche", scelta: "statistiche", a_cavallo: "a_cavallo", esclusa: "esclusa", non_assegnata: "non_assegnata" };

export function datiProfilo(p) {
  const { righe } = assegnaLetture(p);
  const letture = p.letture ?? [];
  // asse N: multiplo di 5 strettamente superiore al massimo, almeno 10 (il bordo resta libero per il rifiuto)
  const Nvalide = letture.filter((r) => r.stato === "valida" && num(r.N)).map((r) => r.N);
  const xMax = Math.max(10, Nvalide.length ? (Math.floor(Math.max(...Nvalide) / 5) + 1) * 5 : 0);

  const gradini = [], marcatori = [];
  let prec = null; // ultimo gradino disegnato, per il raccordo
  righe.forEach((riga, i) => {
    const r = letture[i];
    if (r.stato === "rifiuto") { marcatori.push({ indice: i, tipo: "rifiuto", z: r.z_m, N: xMax }); return; }
    if (r.stato === "mancante") { marcatori.push({ indice: i, tipo: "mancante", z: r.z_m, N: 0 }); return; }
    if (r.stato !== "valida") return;
    // tratto non definito o di lunghezza nulla: nessun gradino, solo il punto (N, z)
    if (riga.z_inizio === null || Math.abs(riga.z_fine - riga.z_inizio) <= EPS) {
      marcatori.push({ indice: i, tipo: "anomalia", z: r.z_m, N: r.N }); prec = null; return;
    }
    const contiguo = prec !== null && Math.abs(prec.z_fine - riga.z_inizio) <= EPS;
    const g = { indice: i, z_inizio: riga.z_inizio, z_fine: riga.z_fine, N: r.N, stile: STILE[riga.stato_assegnazione],
      contiguo, N_precedente: contiguo ? prec.N : null, stato_assegnazione: riga.stato_assegnazione, strato: riga.strato };
    gradini.push(g); prec = g;
  });

  const prefori = letture.filter((r) => r.stato === "preforo" && num(r.z_m)).map((r) => r.z_m);
  const preforo = prefori.length ? { z_da: 0, z_a: Math.max(...prefori) } : null;

  const strati = (p.strati ?? []).filter((s) => num(s.z_da_m) && num(s.z_a_m) && s.z_a_m > s.z_da_m)
    .sort((a, b) => a.z_da_m - b.z_da_m)
    .map((s, k) => ({ id: s.id, z_da: s.z_da_m, z_a: s.z_a_m, etichetta: `${s.id}${s.natura ? " – " + s.natura : ""}`, alterna: k % 2 }));

  // asse profondità: metro intero superiore al più profondo tra ultima lettura e fondo dell'ultimo strato completo
  const zz = letture.filter((r) => num(r.z_m)).map((r) => r.z_m).concat(strati.map((s) => s.z_a));
  const yMax = Math.max(1, Math.ceil(Math.max(0, ...zz) - EPS));
  const q = p.falda?.quota_m;
  const falda = num(q) ? { quota: q, nel_grafico: q <= yMax + EPS } : null;

  // N_precedente, stato_assegnazione e strato dei gradini servono al disegno (raccordi e descrizioni)
  return {
    asseX: { etichetta: p.strumento?.rivestimento_usato ? "Np (colpi punta per tratto)" : "N (colpi per tratto)", max: xMax },
    asseY: { etichetta: "Profondità z (m)", max: yMax },
    gradini, marcatori, preforo, strati, falda,
  };
}
