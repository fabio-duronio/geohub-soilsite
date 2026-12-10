// GeoHub-SoilSite — dichiarazione unica e vista principale delle voci in bozza N_SPT,eq, N60,E, (N1)60,E e Dr.
// Specifica approvata il 10/12/2026, claude/soilsite-v04-vista-bozze-specifica.md. Solo presentazione: nessuna formula
// cambia; i valori vengono dai moduli nspteq.js, n60e.js, cn.js, n160e.js, dr.js. Nulla si salva né si stampa.
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
import { nsptEqLetture } from "./nspteq.js";
import { n60eLetture } from "./n60e.js";
import { cnLetture } from "./cn.js";
import { n160eLetture } from "./n160e.js";
import { drLetture } from "./dr.js";

export const TITOLO_BOZZE = "Valori in bozza — solo per diagnostica e confronto.";
export const DICHIARAZIONE_BOZZE = TITOLO_BOZZE + " " +
  "N_SPT,eq, N60,E, (N1)60,E e Dr derivano da una prova DP convertita in SPT e non sono valori misurati. " +
  "N_SPT,eq applica la relazione energetica della EN ISO 22476-2, Allegato E, eq. E.3, con la convenzione C1 sulle masse. " +
  "N60,E applica la sola correzione energetica di Skempton (1986), eq. (8). " +
  "(N1)60,E applica la normalizzazione di Youd & Idriss (2001), eq. (9), con C_N ≤ 1,7. " +
  "Non sono incluse correzioni per lunghezza delle aste, campionatore e diametro del foro. " +
  "L'applicazione dell'E_R del penetrometro DP a N_SPT,eq è un'ipotesi di progetto; la validità delle correlazioni SPT per la punta conica non è generalmente provata (AGI 1977, §8.2.1). " +
  "Dr deriva da (N1)60,E con la relazione di Skempton (1986), (N1)60/Dr² = 60, correlazione media per sabbie naturali normalmente consolidate; fuori da 0,35–0,85 di Dr e da 49–245 kPa di σ′v0 il valore è un'estensione. " +
  "Non usare questi valori come N60 o (N1)60 in una relazione geotecnica.";

const mostra = (v, c) => (v === null || v === undefined ? "—" : v.toFixed(c).replace(".", ","));

/** Righe della vista principale: { valore, dr, avviso, avvisoCN, avvisoDr, dettaglio } per lettura.
 *  avviso = motivo del «—» oppure avviso di C_N (200 < σ′v0 ≤ 300 kPa) e avviso di Dr (fuori campo), uniti da « · »,
 *  "" altrimenti (Dr dal 10/12/2026, claude/soilsite-dr-specifica.md);
 *  dettaglio = passaggi «N_SPT,eq x · N60,E y · C_N z», «—» per un passaggio non calcolato. */
export function vistaN160e(p) {
  const ns = nsptEqLetture(p).righe, n60 = n60eLetture(p).righe, cn = cnLetture(p).righe, dr = drLetture(p).righe;
  return {
    righe: n160eLetture(p).righe.map((x, i) => ({
      valore: x.valore,
      dr: dr[i]?.valore ?? null,
      avviso: x.valore === null ? x.motivo : [x.avviso, dr[i]?.avviso].filter(Boolean).join(" · "),
      avvisoCN: x.valore !== null && x.avviso !== null,
      avvisoDr: x.valore !== null && !!dr[i]?.avviso,
      dettaglio: `N_SPT,eq ${mostra(ns[i]?.valore, 1)} · N60,E ${mostra(n60[i]?.valore, 1)} · C_N ${mostra(cn[i]?.valore, 3)}`,
    })),
  };
}
