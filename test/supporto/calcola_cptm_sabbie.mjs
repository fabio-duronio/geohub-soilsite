// Supporto al controllo indipendente (v1.0): legge da stdin [[qcM_kPa, sv_eff, QC, OCR, PI, N60]] e scrive i risultati delle funzioni di SoilSite.
import { qcElettrica, calcolaDrCptm, calcolaPhiCptm, alfaSabbie, calcolaM } from "../../moduli/cptm-sabbie.js";
import { fDaPI, calcolaMdp } from "../../moduli/km1990.js";
let t = ""; for await (const x of process.stdin) t += x;
process.stdout.write(JSON.stringify(JSON.parse(t).map(([qc, s, qC, ocr, pi, n60]) => {
  const e = qcElettrica(qc), dr = calcolaDrCptm(e, s, qC, ocr), a = alfaSabbie(100 * dr, ocr === 1), f = fDaPI(pi);
  return [e, dr, calcolaPhiCptm(e, s), a, calcolaM(a, e), f, f === null ? null : calcolaMdp(f, n60)];
})));
