// Vista della prova CPT a punta meccanica (v0.5.0, specifica 12/12/2026): strumento, letture con R_f, statistiche, profilo.
// Disegno soltanto: i dati e i calcoli vengono da modello/cptm.js; nulla si salva se non gli input.
import { STATI_CPTM, TIPI_PUNTA, ASTE_INTERNE, UNITA_KPA, DICHIARAZIONE_CPTM, righeCptm, avvisiCptm, statisticheCptm, datiProfiloCptm } from "../modello/cptm.js";
import { datiColonna } from "../modello/colonna.js";
import { fmt } from "../modello/strati.js";
import { creaGraficoCptm, aggiornaGraficoCptm, disegnaLegendaRetini } from "./grafico.js";

const $ = (id) => document.getElementById(id);
const el = (t, a = {}, ...f) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) k === "class" ? (e.className = v) : e.setAttribute(k, v); e.append(...f); return e; };
const leggiNum = (s) => { const t = String(s).trim().replace(",", "."); if (t === "") return null; const n = Number(t); return Number.isFinite(n) ? n : NaN; };
const mostra = (v) => (v === null || v === undefined ? "" : String(v).replace(".", ","));
const f1 = (x) => (x === null || x === undefined ? "—" : x.toFixed(1).replace(".", ","));
const f2 = (x) => (x === null || x === undefined ? "—" : x.toFixed(2).replace(".", ","));
export const ETICHETTA_UNITA = { kPa: "kPa", MPa: "MPa", "kg/cm2": "kg/cm²" };
const TIPI = { con_manicotto: "con manicotto d'attrito", senza_manicotto: "senza manicotto d'attrito" };
const ASTE = { si: "sì", no: "no", non_noto: "non noto" };

/** Dati dell'elenco delle letture: z, q_c, f_s, stato; calcolati R_f e strato a ogni controllo. cb.controlla ridisegna i risultati. */
export function disegnaStrumentoCptm(p, cb) {
  const s = p.strumento;
  const sel = (id, valore, opzioni, onChange) => { const x = el("select", { id }, ...opzioni.map(([v, t]) => el("option", { value: v }, t))); x.value = valore ?? ""; x.addEventListener("change", () => { onChange(x.value); cb.controlla(); }); return x; };
  const num = (et, k) => { const i = el("input", { type: "text", inputmode: "decimal", value: mostra(s[k]) }); i.addEventListener("input", () => { s[k] = leggiNum(i.value); cb.controlla(); }); return el("label", {}, et, i); };
  $("cptm-strumento").replaceChildren(
    el("label", {}, "Tipo di punta", sel("cptm-punta", s.tipo_punta, [["", "— non indicato —"], ...TIPI_PUNTA.map((k) => [k, TIPI[k]])], (v) => { s.tipo_punta = v || null; })),
    num("Passo nominale (m, facoltativo)", "passo_nominale_m"),
    el("label", {}, "Unità di q_c e f_s inseriti", sel("cptm-unita", s.unita, [["", "— da scegliere —"], ...Object.keys(UNITA_KPA).map((k) => [k, ETICHETTA_UNITA[k]])], (v) => { s.unita = v || null; cb.ridisegnaLetture(); })),
    el("label", {}, "q_c già corretta per il peso delle aste interne", sel("cptm-aste", s.qc_corretta_aste_interne ?? "non_noto", ASTE_INTERNE.map((k) => [k, ASTE[k]]), (v) => { s.qc_corretta_aste_interne = v; })),
    num("C_t dichiarato (informativo, non usato nei calcoli)", "Ct"),
    el("label", {}, "Note sullo strumento", (() => { const i = el("input", { type: "text", value: s.note ?? "" }); i.addEventListener("input", () => { s.note = i.value; cb.controlla(); }); return i; })()));
  $("cptm-dichiarazione").textContent = DICHIARAZIONE_CPTM;
}

export function disegnaLettureCptm(p, cb) {
  const u = ETICHETTA_UNITA[p.strumento.unita] ?? "unità da scegliere";
  const t = el("table", {}, el("thead", {}, el("tr", {}, ...[`z (m)`, `q_c (${u})`, `f_s (${u})`, "Stato", "R_f (%) – rapporto di attrito meccanico", "Strato", ""].map((h) => el("th", {}, h)))));
  const tb = el("tbody");
  p.letture.forEach((r, i) => {
    const inp = (k) => { const x = el("input", { type: "text", inputmode: "decimal", class: "num", value: mostra(r[k]) }); x.disabled = k !== "z_m" && r.stato !== "valida";
      x.addEventListener("input", () => { r[k] = leggiNum(x.value); cb.controlla(); }); return el("td", {}, x); };
    const st = el("select", {}, ...STATI_CPTM.map((k) => el("option", { value: k }, k))); st.value = r.stato;
    st.addEventListener("change", () => { r.stato = st.value; if (r.stato !== "valida") { r.qc = null; r.fs = null; r.assegnazione = null; } cb.ridisegnaLetture(); cb.controlla(); });
    const del = el("button", { type: "button", class: "x", title: "Elimina lettura" }, "×");
    del.addEventListener("click", () => { p.letture.splice(i, 1); cb.ridisegnaLetture(); cb.controlla(); });
    tb.append(el("tr", {}, inp("z_m"), inp("qc"), inp("fs"), el("td", {}, st), el("td", { class: "rf" }, "—"), el("td", { class: "strato" }, "—"), el("td", {}, del)));
  });
  t.append(tb); $("cptm-letture").replaceChildren(t);
}

/** Aggiorna R_f, strato, statistiche, avvisi e profilo; errori = elenco degli errori bloccanti del modello. */
let grafici = null;
export function aggiornaCptm(p, errori, cb) {
  const R = errori.length ? null : righeCptm(p);
  const nomeStrato = (id) => { const s = p.strati.find((x) => x.id === id); return s ? `${id}${s.natura ? " – " + s.natura : ""}` : id; };
  document.querySelectorAll("#cptm-letture tbody tr").forEach((tr, i) => {
    const r = R?.[i], rf = tr.querySelector("td.rf"), ts = tr.querySelector("td.strato");
    rf.textContent = r?.rf == null ? "—" : f1(r.rf); rf.title = r ? (r.motivo ?? "R_f = f_s / q_c × 100") : "dati con errori";
    rf.classList.toggle("non-calcolata", !r || r.rf === null);
    ts.replaceChildren();
    if (!r || r.assegnazione_stato === "non_applicabile") { ts.append("—"); return; }
    if (r.assegnazione_stato === "assegnata") { ts.append(nomeStrato(r.strato)); return; }
    if (r.assegnazione_stato === "non_assegnata") { ts.append(el("span", { class: "avv" }, "non assegnata")); return; }
    const sorted = [...p.strati].sort((a, b) => a.z_da_m - b.z_da_m), z = r.z_m;
    const sel = el("select", { class: r.assegnazione_stato === "a_cavallo" ? "da-scegliere" : "", title: `Quota ${mostra(z)} m sul limite tra due strati` },
      el("option", { value: "" }, "a cavallo: scegliere…"),
      ...sorted.filter((s) => s.z_a_m === z || s.z_da_m === z).map((s) => el("option", { value: s.id }, nomeStrato(s.id))), el("option", { value: "esclusa" }, "esclusa"));
    sel.value = r.assegnazione_stato === "esclusa" ? "esclusa" : r.assegnazione_stato === "scelta" ? r.strato : "";
    sel.addEventListener("change", () => { p.letture[i].assegnazione = sel.value || null; cb.controlla(); });
    ts.append(sel);
  });
  // statistiche
  const S = R ? statisticheCptm(p) : [];
  const riga = (x) => el("tr", {}, el("td", { class: "id" }, x.id), el("td", {}, `${fmt(x.z_da_m)}–${fmt(x.z_a_m)}`), el("td", {}, x.natura || "—"), el("td", {}, `${x.qc.n}/${x.fs.n}/${x.rf.n}`),
    ...["qc", "fs", "rf"].flatMap((g) => { const f = g === "rf" ? f2 : f1; const d = x[g]; return [d.media, d.mediana, d.n === 1 ? "non definita" : d.s, d.min, d.max].map((v) => el("td", { class: "num" }, typeof v === "string" ? v : f(v))); }));
  const intest = ["Strato", "Intervallo (m)", "Natura", "n (q_c/f_s/R_f)", ...["q_c (kPa)", "f_s (kPa)", "R_f (%)"].flatMap((g) => ["media", "mediana", "s", "min", "max"].map((k) => `${g} ${k}`))];
  $("cptm-statistiche").replaceChildren(el("table", { class: "stat" }, el("thead", {}, el("tr", {}, ...intest.map((h) => el("th", {}, h)))), el("tbody", {}, ...S.map(riga))));
  // avvisi non bloccanti
  const colonna = datiColonna(p);
  const av = errori.length ? [] : [...avvisiCptm(p), ...colonna.avvisi, ...(R.some((r) => r.assegnazione_stato === "a_cavallo") ? ["Letture a cavallo di un limite di strato senza scelta: escluse dalle statistiche."] : [])];
  $("cptm-avvisi").replaceChildren(...av.map((m) => el("li", {}, m)));
  // profilo
  $("cptm-profilo-messaggio").hidden = !errori.length; $("cptm-profilo").hidden = errori.length > 0;
  if (errori.length) return;
  if (!grafici) {
    grafici = ["qc", "fs", "rf"].map((id, k) => { const c = el("canvas", { "aria-label": `Profilo di ${["q_c", "f_s", "R_f"][k]} con la profondità` }); const box = el("div", { class: "cptm-pannello" }, c); $("cptm-profilo").append(box); return creaGraficoCptm(c, k === 0); });
  }
  const d = datiProfiloCptm(p);
  grafici.forEach((g, k) => aggiornaGraficoCptm(g, d, d.pannelli[k], k === 0 ? colonna : null));
  disegnaLegendaRetini($("cptm-colonna-legenda"), colonna.legenda);
}
