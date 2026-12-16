// GeoHub-SoilSite — dichiarazione unica e vista principale delle voci derivate (calcolabili con avvertenza dalla v1.0.4) N_SPT,eq, N60,E, (N1)60,E, Dr, φ′, c_u ed E′.
// φ′, c_u ed E′ dal 10/12/2026 (v0.4.2), claude/soilsite-v042-km1990-specifica.md, §3.
// Specifica approvata il 10/12/2026, claude/soilsite-v04-vista-bozze-specifica.md. Solo presentazione: nessuna formula
// cambia; i valori vengono dai moduli nspteq.js, n60e.js, cn.js, n160e.js, dr.js. Nulla si salva né si stampa.
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
import { nsptEqLetture } from "./nspteq.js";
import { n60eLetture } from "./n60e.js";
import { cnLetture } from "./cn.js";
import { n160eLetture } from "./n160e.js";
import { drLetture } from "./dr.js";
import { phiLetture, cuLetture, eLetture, mLetture } from "./km1990.js";

// v1.0.4 (scheda approvata il 16/12/2026): voci calcolabili con avvertenza; N_SPT,eq resta metodo Pasqualini ricostruito.
export const TITOLO_BOZZE = "Valori stimati da correlazione, calcolabili con avvertenza.";
export const DICHIARAZIONE_BOZZE = TITOLO_BOZZE + " " +
  "N_SPT,eq, N60,E, (N1)60,E, Dr, φ′, c_u, E′ e M derivano da una prova DP convertita in SPT e non sono valori misurati. " +
  "N_SPT,eq applica il β di Pasqualini (1983), ricostruito da fonte secondaria, nella forma della EN ISO 22476-2, Allegato E, eq. E.3, con la convenzione C1 sulle masse. " +
  "N60,E applica la sola correzione energetica di Skempton (1986), eq. (8). " +
  "(N1)60,E applica la normalizzazione di Youd, Idriss et al. (2001), eq. (9), con C_N ≤ 1,7. " +
  "Non sono incluse correzioni per lunghezza delle aste, campionatore e diametro del foro. " +
  "L'applicazione dell'E_R del penetrometro DP a N_SPT,eq è un'ipotesi di progetto; la validità delle correlazioni SPT per la punta conica non è generalmente provata (AGI 1977, §8.2.1). " +
  "Dr deriva da (N1)60,E con la relazione di Skempton (1986), (N1)60/Dr² = 60, correlazione media per sabbie naturali normalmente consolidate; fuori da 0,35–0,85 di Dr e da 49–245 kPa di σ′v0 il valore è un'estensione. " +
  "φ′, c_u, E′ e M derivano da N60,E con le correlazioni di Kulhawy & Mayne (1990), EPRI EL-6800, con pa = 101,3 kPa (p. 1-7); N60,E al posto di N per φ′, c_u e M è una convenzione di modello. " +
  "φ′ = tan⁻¹[N60,E / (12,2 + 20,3·σ′v0/pa)]^0,34 (eq. 4-11, p. 4-14), per terreni granulari, da non usare sotto 1–2 m di profondità. " +
  "c_u = 0,06·pa·N60,E (eq. 4-59, p. 4-53), per terreni coesivi; le correlazioni tra c_u e N sono deboli. " +
  "E′ = k·pa·N60,E con k = 5 per sabbie con fini, 10 per sabbie pulite NC e 15 per sabbie pulite OC, scelto per strato (eq. 5-26a–c, pp. 5-17 e 5-18), stima di primo ordine. " +
  "M = f·pa·N60,E (eq. 6-13, p. 6-8) per terreni coesivi, con f dalla Fig. 6-9 (p. 6-9) in funzione dell'indice di plasticità PI dello strato: valori letti dalla Fig. 6-9, precisione ±0,05 (±0,1 vicino a PI 15), interpolati linearmente solo tra PI 15 e 65, senza estrapolazione; correlazione poco robusta, da usare con cautela. " +
  "Con N = 0 Dr, φ′, c_u, E′ e M non sono calcolati (correlazione non applicabile). " +
  "L'attrito laterale sulle aste non è misurato né corretto: le correlazioni presuppongono che sia trascurabile (EN ISO 22476-2:2005, §6). " +
  "Non usare questi valori come N60 o (N1)60 in una relazione geotecnica.";

const mostra = (v, c) => (v === null || v === undefined ? "—" : v.toFixed(c).replace(".", ","));

/** Righe della vista principale: { valore, dr, avviso, avvisoCN, avvisoDr, dettaglio } per lettura.
 *  avviso = motivo del «—» oppure avviso di C_N (200 < σ′v0 ≤ 300 kPa) e avviso di Dr (fuori campo), uniti da « · »,
 *  "" altrimenti (Dr dal 10/12/2026, claude/soilsite-dr-specifica.md);
 *  dettaglio = passaggi «N_SPT,eq x · N60,E y · C_N z», «—» per un passaggio non calcolato. */
export function vistaN160e(p) {
  const ns = nsptEqLetture(p).righe, n60 = n60eLetture(p).righe, cn = cnLetture(p).righe, dr = drLetture(p).righe;
  const phi = phiLetture(p).righe, cu = cuLetture(p).righe, ed = eLetture(p).righe, md = mLetture(p).righe;
  return {
    righe: n160eLetture(p).righe.map((x, i) => {
      const avviso = x.valore === null ? x.motivo : [x.avviso, dr[i]?.avviso].filter(Boolean).join(" · ");
      return {
      valore: x.valore,
      dr: dr[i]?.valore ?? null,
      avviso,
      avvisoCN: x.valore !== null && x.avviso !== null,
      avvisoDr: x.valore !== null && !!dr[i]?.avviso,
      dettaglio: `N_SPT,eq ${mostra(ns[i]?.valore, 1)} · N60,E ${mostra(n60[i]?.valore, 1)} · C_N ${mostra(cn[i]?.valore, 3)}`,
      // φ′, c_u ed E′ (v0.4.2): valori; avvisi e motivi di φ′ uniti senza ripetere quelli già nell'avviso di (N1)60,E e Dr;
      // senza N60,E il motivo è già nell'avviso di (N1)60,E; il motivo di E′ (strato o caso) va solo nel suggerimento della cella
      phi: phi[i]?.valore ?? null, cu: cu[i]?.valore ?? null, e: ed[i]?.valore ?? null, eMotivo: ed[i]?.motivo ?? null,
      // M (v1.0, eq. 6-13): f usato nel calcolo nel suggerimento; motivo solo nel suggerimento, avviso di PI mancante nella colonna
      m: md[i]?.valore ?? null, mF: md[i]?.f ?? null, mMotivo: md[i]?.motivo ?? null,
      avvisoKM: n60[i]?.valore == null ? "" : [...new Set([phi[i]?.valore === null ? `φ′ non calcolato: ${phi[i].motivo}` : phi[i]?.avviso,
        cu[i]?.avviso, ed[i]?.avviso, md[i]?.avviso].filter(Boolean).flatMap((a) => a.split(" · ")))]
        .filter((a) => !avviso.split(" · ").includes(a)).join(" · "),
      };
    }),
  };
}
