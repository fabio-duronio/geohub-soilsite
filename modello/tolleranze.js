// Tolleranze comuni a DP e CPTM (v1.0.2, audit 4, D2: una sola tolleranza per avviso e calcolo).
// Convenzione dell'app, non normativa: scarti entro 1 mm sono attribuiti all'arrotondamento delle quote registrate.
export const TOLLERANZA_PASSO_M = 0.001;
/** Vero se |a − b| ≤ 1 mm (con margine numerico). */
export const entroTolleranza = (a, b) => Math.abs(a - b) <= TOLLERANZA_PASSO_M + 1e-9;
