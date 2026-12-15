// Disegno dei retini CARG su canvas (dati in modello/retini.js e app/retini-svg.js). Colore secondo la genesi (v1.0, modello/genesi.js), nero di default; scala fissa in px per mm.
import { RETINI } from "../modello/retini.js";
import { SVG, VIEWBOX } from "./retini-svg.js";

export const PX_PER_MM = 4; // px CSS per mm del retino (a schermo e nell'immagine di stampa)
const NERO = "#000000";
const piastrelle = new Map(); // id@densità → canvas della piastrella

/** Piastrella del retino (canvas) e dimensioni in px CSS. */
function piastrella(id, dpr, colore = NERO) {
  const chiave = `${id}@${dpr}@${colore}`;
  if (piastrelle.has(chiave)) return piastrelle.get(chiave);
  const r = RETINI[id], k = PX_PER_MM * dpr;
  const c = document.createElement("canvas"), g = c.getContext("2d");
  if (r.svg) {
    const s = SVG[r.svg], sc = r.larghezza / VIEWBOX[0];
    const w = r.larghezza, h = r.passo_y ?? VIEWBOX[1] * sc;
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    g.scale(k * sc, k * sc); g.fillStyle = colore; // blocchi: colorati per genesi come nella libreria (SVG incorporato)
    for (const d of s.percorsi) g.fill(new Path2D(d));
    for (const [x, y, rw, rh] of s.rettangoli) g.fillRect(x, y, rw, rh);
  } else {
    const w = r.righe[0].i, h = r.d;
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    g.scale(c.width / w, c.height / h); g.fillStyle = colore; g.strokeStyle = colore;
    for (const riga of r.righe) for (const mk of riga.marcatori) {
      const x0 = riga.along + mk.x, y0 = riga.off + mk.y;
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
        const x = ((x0 % w) + w) % w + dx, y = ((y0 % h) + h) % h + dy;
        if (mk.f === "rett") g.fillRect(x - mk.w / 2, y - mk.h / 2, mk.w, mk.h);
        else {
          g.beginPath(); g.arc(x, y, mk.w / 2, 0, 2 * Math.PI);
          if (mk.f === "pieno") g.fill(); else { g.lineWidth = Math.max(0.1, 0.6 / k); g.stroke(); }
        }
      }
    }
  }
  const out = { canvas: c, dpr };
  piastrelle.set(chiave, out);
  return out;
}

/** Motivo di riempimento per il contesto dato (densità di pixel dpr del canvas di destinazione). */
export function motivo(ctx, id, dpr = 1, colore = NERO) {
  const p = piastrella(id, dpr, colore), pat = ctx.createPattern(p.canvas, "repeat");
  pat.setTransform(new DOMMatrix().scale(1 / dpr));
  return pat;
}

/** Campione per la legenda: immagine PNG 40 × 20 px con bordo; bianca per «non riconosciuto». */
export function campioneRetino(id, colore = NERO) {
  const dpr = 2, c = document.createElement("canvas"); c.width = 40 * dpr; c.height = 20 * dpr;
  const g = c.getContext("2d"); g.scale(dpr, dpr);
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, 40, 20);
  if (id) { g.fillStyle = motivo(g, id, dpr, colore); g.fillRect(0, 0, 40, 20); }
  g.strokeStyle = NERO; g.lineWidth = 1; g.strokeRect(0.5, 0.5, 39, 19);
  const img = document.createElement("img"); img.className = "campione"; img.src = c.toDataURL("image/png"); img.width = 40; img.height = 20; img.alt = "";
  return img;
}
