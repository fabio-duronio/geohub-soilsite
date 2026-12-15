// Profilo N/profondità con Chart.js 4.4.4 (vendor/chart.js, globale `Chart`). Specifica approvata il 02/12/2026.
// Disegno soltanto: i dati vengono da modello/profilo.js e nulla si salva. Il grafico si crea una volta e si
// aggiorna con update("none"). Gli stati si distinguono per forma e colore insieme (tratteggio, simbolo).
import { fmt } from "../modello/strati.js";
import { motivo, campioneRetino } from "./retini.js";

const C = { stat: "#2f6b4f", cavallo: "#c66a00", grigio: "#7d8a83", rifiuto: "#b53332", falda: "#2a62b8", ink: "#1d2a24", mut: "#5b6b63" };
const FONT = "system-ui, Segoe UI, Roboto, sans-serif";
// Voci dei gradini: ordine fisso dei dataset e della legenda.
const LINEE = [
  { stile: "statistiche", label: "letture nelle statistiche", colore: C.stat, dash: [], spessore: 2.5 },
  { stile: "a_cavallo", label: "a cavallo, senza scelta", colore: C.cavallo, dash: [10, 4], spessore: 2.2 },
  { stile: "esclusa", label: "esclusa", colore: C.grigio, dash: [5, 5], spessore: 2 },
  { stile: "non_assegnata", label: "non assegnata", colore: C.grigio, dash: [1, 4], spessore: 2.2 },
];
const PUNTI = [
  { tipo: "anomalia", label: "tratto nullo o non definito", stile: "rectRot", raggio: 5, riempimento: C.grigio, bordo: C.grigio },
  { tipo: "rifiuto", label: "rifiuto", stile: "triangle", raggio: 7, riempimento: C.rifiuto, bordo: C.rifiuto },
  { tipo: "mancante", label: "mancante", stile: "circle", raggio: 5, riempimento: "#ffffff", bordo: C.ink },
];
const NOMI_STATO = { assegnata: "nello strato", scelta: "strato scelto", a_cavallo: "a cavallo, senza scelta", esclusa: "esclusa", non_assegnata: "non assegnata" };

// Stato legato all'istanza: chart.$profilo = ultimo profilo disegnato (letto dai plugin), chart.$stratigrafia = ultima
// colonna stratigrafica (modello/colonna.js). Più grafici (schermo e stampa) non si sovrascrivono a vicenda.
// Colonna stratigrafica: striscia a sinistra dell'asse delle profondità, sullo stesso grafico (stessa scala y).
const COL_X0 = 4, COL_W = 56, COL_SPAZIO = 14;

/** Punti di un gradino: raccordo orizzontale dal gradino precedente (se contiguo), poi N costante lungo il tratto. */
function puntiGradino(g) {
  const descr = `z ${fmt(g.z_fine)} m · N ${g.N} · tratto ${fmt(g.z_inizio)}–${fmt(g.z_fine)} m · ${NOMI_STATO[g.stato_assegnazione]}${g.strato ? " " + g.strato : ""}`;
  const p = g.contiguo ? [{ x: g.N_precedente, y: g.z_inizio, descr }] : [];
  return p.concat({ x: g.N, y: g.z_inizio, descr }, { x: g.N, y: g.z_fine, descr });
}
/** Serie di uno stile: gradini contigui dello stesso stile in un'unica linea; altrimenti interruzione (null). */
function serieStile(gradini, stile) {
  const out = [];
  gradini.forEach((g, i) => {
    if (g.stile !== stile) return;
    const p = puntiGradino(g);
    const continua = g.contiguo && gradini[i - 1]?.stile === stile && out.length;
    if (continua) out.push(...p.slice(1)); // il primo punto del raccordo coincide con l'ultimo della linea
    else { if (out.length) out.push({ x: null, y: null }); out.push(...p); }
  });
  return out;
}
const descrMarcatore = (m) => m.tipo === "rifiuto" ? `z ${fmt(m.z)} m · rifiuto (nessun valore)`
  : m.tipo === "mancante" ? `z ${fmt(m.z)} m · lettura mancante` : `z ${fmt(m.z)} m · N ${m.N} · tratto nullo o non definito`;

// Campitura del preforo: righe diagonali grigie su fondo grigio chiaro.
function campitura(ctx) {
  const c = document.createElement("canvas"); c.width = c.height = 8;
  const g = c.getContext("2d");
  g.fillStyle = "#e4e7e5"; g.fillRect(0, 0, 8, 8);
  g.strokeStyle = "#8f9993"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 8); g.lineTo(8, 0); g.moveTo(-2, 2); g.lineTo(2, -2); g.moveTo(6, 10); g.lineTo(10, 6); g.stroke();
  return ctx.createPattern(c, "repeat");
}
const LARGHEZZA_PREFORO = 14; // px, fascia lungo l'asse della profondità

const sfondo = {
  id: "profiloSfondo",
  beforeDraw(chart) { // prima di griglia e assi: fondo bianco, fasce degli strati, preforo
    const { ctx, chartArea: a, scales: { y } } = chart, dati = chart.$profilo;
    ctx.save(); ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, chart.width, chart.height);
    if (dati) {
      for (const s of dati.strati) {
        const y0 = y.getPixelForValue(s.z_da), y1 = y.getPixelForValue(Math.min(s.z_a, dati.asseY.max));
        ctx.fillStyle = s.alterna ? "#e9ece9" : "#f3f5f3"; ctx.fillRect(a.left, y0, a.right - a.left, y1 - y0);
      }
      if (dati.preforo) {
        const y0 = y.getPixelForValue(dati.preforo.z_da), y1 = y.getPixelForValue(dati.preforo.z_a);
        ctx.fillStyle = campitura(ctx); ctx.fillRect(a.left, y0, LARGHEZZA_PREFORO, y1 - y0);
      }
    }
    ctx.restore();
  },
  beforeDatasetsDraw(chart) { // limiti degli strati e falda, sotto i gradini
    const dati = chart.$profilo;
    if (!dati) return;
    const { ctx, chartArea: a, scales: { y } } = chart;
    ctx.save(); ctx.lineWidth = 1; ctx.strokeStyle = "#a9b3ad";
    for (const s of dati.strati) for (const z of [s.z_da, s.z_a]) {
      if (z <= 0 || z > dati.asseY.max) continue;
      const yy = Math.round(y.getPixelForValue(z)) + 0.5; ctx.beginPath(); ctx.moveTo(a.left, yy); ctx.lineTo(a.right, yy); ctx.stroke();
    }
    if (dati.falda?.nel_grafico) {
      const yy = Math.round(y.getPixelForValue(dati.falda.quota));
      ctx.strokeStyle = C.falda; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(a.left, yy); ctx.lineTo(a.right, yy); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = C.falda; ctx.font = `600 11px ${FONT}`; ctx.textAlign = "left"; ctx.textBaseline = "bottom";
      ctx.fillText(`falda ${fmt(dati.falda.quota)} m`, a.left + LARGHEZZA_PREFORO + 6, yy - 3);
    }
    ctx.restore();
  },
  afterDraw(chart) { disegnaColonna(chart); },
  afterDatasetsDraw(chart) { // etichette: strati al bordo destro, P sul preforo, R accanto al rifiuto
    const dati = chart.$profilo;
    if (!dati) return;
    const { ctx, chartArea: a, scales: { x, y } } = chart;
    ctx.save(); ctx.font = `11px ${FONT}`; ctx.textBaseline = "top"; ctx.textAlign = "right"; ctx.fillStyle = C.mut;
    for (const s of dati.strati) if (s.z_da < dati.asseY.max) ctx.fillText(s.etichetta, a.right - 16, y.getPixelForValue(s.z_da) + 4);
    if (dati.preforo) {
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `700 11px ${FONT}`; ctx.fillStyle = C.ink;
      ctx.fillText("P", a.left + LARGHEZZA_PREFORO / 2, (y.getPixelForValue(dati.preforo.z_da) + y.getPixelForValue(dati.preforo.z_a)) / 2);
    }
    ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.font = `700 12px ${FONT}`; ctx.fillStyle = C.rifiuto;
    for (const m of dati.marcatori) if (m.tipo === "rifiuto") ctx.fillText("R", x.getPixelForValue(m.N) - 10, y.getPixelForValue(m.z));
    ctx.restore();
  },
};

/** Colonna stratigrafica: fasce con retino CARG (bianche se non riconosciute), linee nette ai limiti, falda, numero dello strato. */
function disegnaColonna(chart) {
  const { ctx, chartArea: a, scales: { y } } = chart;
  const x0 = COL_X0, x1 = COL_X0 + COL_W, dpr = chart.currentDevicePixelRatio;
  const info = { x0, x1, fasce: [] }; chart.$colonna = info;
  const dati = chart.$profilo, colonna = chart.$stratigrafia;
  if (!dati || !colonna) return;
  const zmax = dati.asseY.max, Y = (z) => y.getPixelForValue(Math.min(z, zmax));
  ctx.save();
  ctx.font = `600 10px ${FONT}`; ctx.fillStyle = C.ink; ctx.textAlign = "center"; ctx.textBaseline = "bottom";
  ctx.fillText("Stratigrafia", (x0 + x1) / 2, a.top - 4);
  for (const f of colonna.fasce) {
    if (f.z_da >= zmax) continue;
    const y0 = Y(f.z_da), y1 = Y(f.z_a);
    info.fasce.push({ id: f.id, y0, y1 });
    ctx.fillStyle = "#ffffff"; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    if (f.retino) { ctx.fillStyle = motivo(ctx, f.retino.id, dpr, f.colore); ctx.fillRect(x0, y0, x1 - x0, y1 - y0); }
    ctx.strokeStyle = "#000000"; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0, x1 - x0 - 1, y1 - y0);
  }
  ctx.strokeStyle = "#000000"; ctx.lineWidth = 1.5; // linea netta di cambio litologia
  for (const z of colonna.limiti) if (z <= zmax) { const yy = Math.round(Y(z)) + 0.5; ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x1, yy); ctx.stroke(); }
  if (colonna.falda && colonna.falda.quota <= zmax) {
    const yy = Math.round(Y(colonna.falda.quota));
    ctx.strokeStyle = C.falda; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(x0 - 2, yy); ctx.lineTo(x1 + 2, yy); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.font = `700 10px ${FONT}`; ctx.textBaseline = "middle";
  for (const f of info.fasce) {
    if (f.y1 - f.y0 < 14) continue;
    const ym = (f.y0 + f.y1) / 2, w = ctx.measureText(f.id).width + 8;
    ctx.fillStyle = "#ffffff"; ctx.fillRect((x0 + x1 - w) / 2, ym - 7, w, 14);
    ctx.strokeStyle = "#000000"; ctx.lineWidth = 0.8; ctx.strokeRect((x0 + x1 - w) / 2, ym - 7, w, 14);
    ctx.fillStyle = "#000000"; ctx.fillText(f.id, (x0 + x1) / 2, ym + 0.5);
  }
  ctx.restore();
}

export function creaGrafico(canvas, extra = {}) { // extra: opzioni aggiuntive (es. devicePixelRatio per la stampa)
  const datasets = [
    ...LINEE.map((l) => ({ label: l.label, data: [], showLine: true, spanGaps: false, borderColor: l.colore, backgroundColor: l.colore,
      borderDash: l.dash, borderWidth: l.spessore, borderCapStyle: l.dash.length ? "round" : "butt", pointRadius: 0, pointHoverRadius: 3, pointHitRadius: 6 })),
    ...PUNTI.map((m) => ({ label: m.label, data: [], showLine: false, pointStyle: m.stile, pointRadius: m.raggio, pointHoverRadius: m.raggio + 1,
      backgroundColor: m.riempimento, borderColor: m.bordo, pointBorderWidth: 1.5, clip: false })),
  ];
  return new Chart(canvas, {
    type: "scatter", data: { datasets }, plugins: [sfondo],
    options: {
      responsive: true, maintainAspectRatio: false, animation: false, locale: "it-IT", ...extra,
      layout: { padding: { left: COL_W + COL_SPAZIO, right: 12, bottom: 4 } },
      scales: {
        x: { type: "linear", position: "top", min: 0, max: 10, ticks: { stepSize: 5, font: { family: FONT, size: 11 } },
          title: { display: true, text: "N (colpi per tratto)", font: { family: FONT, size: 12 } }, grid: { color: "#dfe4e0" } },
        y: { type: "linear", reverse: true, min: 0, max: 1, ticks: { stepSize: 1, font: { family: FONT, size: 11 } },
          title: { display: true, text: "Profondità z (m)", font: { family: FONT, size: 12 } }, grid: { color: "#dfe4e0" } },
      },
      plugins: {
        legend: { display: false }, // legenda HTML sotto il grafico, con il campione di linea e simbolo
        tooltip: { callbacks: { title: () => "", label: (c) => c.raw.descr ?? "" } },
      },
    },
  });
}

/** Aggiorna l'istanza esistente con i dati di datiProfilo(p). */
export function aggiornaGrafico(chart, d, col = null) {
  chart.$profilo = d; chart.$stratigrafia = col;
  const ds = chart.data.datasets;
  LINEE.forEach((l, k) => { ds[k].data = serieStile(d.gradini, l.stile); });
  PUNTI.forEach((m, k) => { ds[LINEE.length + k].data = d.marcatori.filter((x) => x.tipo === m.tipo).map((x) => ({ x: x.N, y: x.z, descr: descrMarcatore(x) })); });
  const s = chart.options.scales;
  s.x.max = d.asseX.max; s.x.title.text = d.asseX.etichetta; s.y.max = d.asseY.max; s.y.title.text = d.asseY.etichetta;
  chart.update("none");
}

// Legenda HTML: campione SVG (linea o simbolo) e testo; sempre visibile, anche per le voci senza dati.
const SVG = "http://www.w3.org/2000/svg";
const svg = (tag, a) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };
function campione(voce) {
  const s = svg("svg", { width: 30, height: 14, viewBox: "0 0 30 14", "aria-hidden": "true" });
  if (voce.linea) s.append(svg("line", { x1: 2, y1: 7, x2: 28, y2: 7, stroke: voce.colore, "stroke-width": voce.spessore,
    "stroke-dasharray": voce.dash.join(" ") || "none", "stroke-linecap": voce.dash.length ? "round" : "butt" }));
  else if (voce.forma === "triangle") s.append(svg("polygon", { points: "15,1 22,13 8,13", fill: C.rifiuto }));
  else if (voce.forma === "circle") s.append(svg("circle", { cx: 15, cy: 7, r: 5, fill: "#fff", stroke: C.ink, "stroke-width": 1.5 }));
  else if (voce.forma === "rectRot") s.append(svg("polygon", { points: "15,2 20,7 15,12 10,7", fill: C.grigio }));
  else if (voce.forma === "preforo") {
    // Campitura disegnata direttamente (fondo e diagonali «/» ritagliate sul rettangolo 14 × 12), senza <pattern> né id:
    // la legenda esiste in due copie (schermo e stampa) e un riferimento url(#…) si risolverebbe sulla copia nascosta.
    const X0 = 8, Y0 = 1, X1 = 22, Y1 = 13, PASSO = 4 * Math.SQRT2; // stessa spaziatura della campitura precedente
    s.append(svg("rect", { x: X0, y: Y0, width: X1 - X0, height: Y1 - Y0, fill: "#e4e7e5" }));
    for (let c = X0 + Y0 + PASSO / 2; c < X1 + Y1; c += PASSO) { // retta x + y = c
      const xa = Math.max(X0, c - Y1), xb = Math.min(X1, c - Y0);
      s.append(svg("line", { x1: xa, y1: c - xa, x2: xb, y2: c - xb, stroke: "#8f9993", "stroke-width": 1.2 }));
    }
    s.append(svg("rect", { x: X0, y: Y0, width: X1 - X0, height: Y1 - Y0, fill: "none", stroke: "#8f9993" }));
  }
  return s;
}
/** Legenda dei retini usati nella prova (modello/colonna.js): campione e testo «sigla – nome» o «non riconosciuto». */
export function disegnaLegendaRetini(ul, legenda) {
  ul.replaceChildren(...legenda.map((v) => { const li = document.createElement("li"); li.append(campioneRetino(v.retino, v.colore), v.testo); return li; }));
}

export function disegnaLegenda(ul) {
  const voci = [
    ...LINEE.map((l) => ({ ...l, linea: true })),
    { label: PUNTI[0].label, forma: "rectRot" },
    { label: "preforo", forma: "preforo" },
    { label: "rifiuto (R)", forma: "triangle" },
    { label: "mancante", forma: "circle" },
    { label: "falda", linea: true, colore: C.falda, dash: [6, 4], spessore: 2 },
  ];
  ul.replaceChildren(...voci.map((v) => { const li = document.createElement("li"); li.append(campione(v), v.label); return li; }));
}

// Profilo CPTM (v0.5.0): un grafico per pannello (q_c, f_s, R_f) con la stessa scala delle profondità; il primo pannello porta
// la colonna stratigrafica (stesso disegno del profilo DP). Un punto per ogni lettura valida con il dato, collegati in ordine di quota.
export function creaGraficoCptm(canvas, conColonna, extra = {}) {
  return new Chart(canvas, {
    type: "scatter", plugins: [sfondo],
    data: { datasets: [{ label: "letture", data: [], showLine: true, spanGaps: false, borderColor: C.stat, backgroundColor: C.stat, borderWidth: 2, pointRadius: 3.5, pointHoverRadius: 5 },
      // seconda serie (v0.5.2): c_u con N_k,max, tratteggiata; vuota negli altri pannelli
      { label: "N_k,max", data: [], showLine: true, borderColor: C.stat, backgroundColor: "#fff", borderDash: [5, 4], borderWidth: 1.5, pointRadius: 2.5, pointHoverRadius: 4 }] },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false, locale: "it-IT", ...extra,
      layout: { padding: { left: conColonna ? COL_W + COL_SPAZIO : 12, right: 12, bottom: 4 } },
      scales: {
        x: { type: "linear", position: "top", min: 0, ticks: { font: { family: FONT, size: 11 } }, title: { display: true, text: "", font: { family: FONT, size: 12 } }, grid: { color: "#dfe4e0" } },
        y: { type: "linear", reverse: true, min: 0, max: 1, ticks: { stepSize: 1, font: { family: FONT, size: 11 } },
          title: { display: conColonna, text: "Profondità z (m)", font: { family: FONT, size: 12 } }, grid: { color: "#dfe4e0" } },
      },
      plugins: { legend: { display: false }, tooltip: { callbacks: { title: () => "", label: (c) => c.raw.descr ?? "" } } },
    },
  });
}
/** pannello: elemento di datiProfiloCptm(p).pannelli; col: colonna stratigrafica (solo primo pannello) o null. */
export function aggiornaGraficoCptm(chart, d, pannello, col = null) {
  chart.$profilo = { strati: d.strati.map((s) => ({ ...s, etichetta: "" })), asseY: d.asseY, falda: d.falda ? { quota: d.falda.quota, nel_grafico: d.falda.quota <= d.asseY.max } : null, marcatori: [], preforo: null };
  chart.$stratigrafia = col;
  chart.data.datasets[0].data = pannello.punti.map((q) => (q === null ? { x: NaN, y: NaN, descr: "" } : { x: q.x, y: q.y, descr: `z ${fmt(q.y)} m · ${pannello.etichetta.split(" – ")[0]} ${fmt(q.x)}` })); // null → punto NaN = interruzione della linea (v1.0)
  chart.data.datasets[1].data = (pannello.punti_alt ?? []).map((q) => ({ x: q.x, y: q.y, descr: `z ${fmt(q.y)} m · c_u con N_k,max ${fmt(q.x)}` }));
  const s = chart.options.scales;
  s.x.title.text = pannello.etichetta; s.y.max = d.asseY.max;
  chart.update("none");
}
