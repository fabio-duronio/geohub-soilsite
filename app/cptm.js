// Vista della prova CPT a punta meccanica (v0.5.0, specifica 12/12/2026): strumento, letture con R_f, statistiche, profilo.
// Disegno soltanto: i dati e i calcoli vengono da modello/cptm.js; nulla si salva se non gli input.
import { STATI_CPTM, TIPI_PUNTA, ASTE_INTERNE, UNITA_KPA, DICHIARAZIONE_CPTM, righeCptm, avvisiCptm, statisticheCptm, datiProfiloCptm } from "../modello/cptm.js";
import { datiColonna } from "../modello/colonna.js";
import { fmt } from "../modello/strati.js";
import { creaGraficoCptm, aggiornaGraficoCptm, disegnaLegendaRetini } from "./grafico.js";
// c_u (bozza) e tensioni per la CPTM (v0.5.2, specifica approvata il 14/12/2026, claude/soilsite-v052-cu-cptm-specifica.md)
import { cuCptmLetture, statisticheCuCptm, avvisiCuCptm, pannelloCuCptm, DICHIARAZIONE_CU_CPTM, NOTA_PERCORSI_CU } from "../moduli/cu-cptm.js";
import { avvisiRiga } from "./avvisi.js";
// Dr, φ′ e M da CPTM (v1.0, scheda approvata il 15/12/2026, A1–A5)
import { cptmSabbieLetture, DICHIARAZIONE_CPTM_SABBIE } from "../moduli/cptm-sabbie.js";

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
  // intestazioni di gruppo per categoria (v1.0): Dati · Tensioni · Resistenza · Deformabilità · Avvisi
  const g = (t, n) => el("th", { colspan: String(n) }, t);
  const t = el("table", {}, el("thead", {}, el("tr", { class: "gruppi" }, g("Dati", 6), g("Tensioni", 2), g("Resistenza", 3), g("Deformabilità", 1), g("Avvisi", 2), g("", 1)),
    el("tr", {}, ...[`z (m)`, `q_c (${u})`, `f_s (${u})`, "Stato", "R_f (%) – rapporto di attrito meccanico", "Strato",
    "σv0 (kPa)", "σ′v0 (kPa)", "c_u (kPa, bozza)", "Dr (%, bozza)", "φ′ (°, bozza)", "M (MPa, bozza)", "Avviso c_u", "Avviso Dr, φ′, M", ""].map((h) => el("th", {}, h)))));
  const tb = el("tbody");
  p.letture.forEach((r, i) => {
    const inp = (k) => { const x = el("input", { type: "text", inputmode: "decimal", class: "num", value: mostra(r[k]) }); x.disabled = k !== "z_m" && r.stato !== "valida";
      x.addEventListener("input", () => { r[k] = leggiNum(x.value); cb.controlla(); }); return el("td", {}, x); };
    const st = el("select", {}, ...STATI_CPTM.map((k) => el("option", { value: k }, k))); st.value = r.stato;
    st.addEventListener("change", () => { r.stato = st.value; if (r.stato !== "valida") { r.qc = null; r.fs = null; r.assegnazione = null; } cb.ridisegnaLetture(); cb.controlla(); });
    const del = el("button", { type: "button", class: "x", title: "Elimina lettura" }, "×");
    del.addEventListener("click", () => { p.letture.splice(i, 1); cb.ridisegnaLetture(); cb.controlla(); });
    tb.append(el("tr", {}, inp("z_m"), inp("qc"), inp("fs"), el("td", {}, st), el("td", { class: "rf" }, "—"), el("td", { class: "strato" }, "—"),
      el("td", { class: "sv0 num" }, "—"), el("td", { class: "sv0e num" }, "—"), el("td", { class: "cu num" }, "—"),
      el("td", { class: "dr num" }, "—"), el("td", { class: "phi num" }, "—"), el("td", { class: "m num" }, "—"),
      el("td", { class: "avviso-cu" }), el("td", { class: "avviso-sabbie" }), el("td", {}, del)));
  });
  t.append(tb); $("cptm-letture").replaceChildren(t);
}

/** Aggiorna R_f, strato, statistiche, avvisi e profilo; errori = elenco degli errori bloccanti del modello. */
let grafici = null;
export function aggiornaCptm(p, errori, cb) {
  const R = errori.length ? null : righeCptm(p);
  const nomeStrato = (id) => { const s = p.strati.find((x) => x.id === id); return s ? `${id}${s.natura ? " – " + s.natura : ""}` : id; };
  const CU = errori.length ? null : cuCptmLetture(p);
  document.querySelectorAll("#cptm-letture tbody tr").forEach((tr, i) => {
    const c = CU?.righe[i];
    tr.querySelector("td.sv0").textContent = f1(c?.sigma_v0); tr.querySelector("td.sv0e").textContent = f1(c?.sigma_v0_eff);
    tr.querySelector("td.sv0e").title = c && c.sigma_v0_eff === null ? (c.motivo_tensioni ?? "falda non dichiarata: σ′v0 non calcolata") : "";
    const tcu = tr.querySelector("td.cu");
    tcu.textContent = c?.cu == null ? "—" : f1(c.cu) + (c.cu_nkmax == null ? "" : ` (${f1(c.cu_nkmax)})`);
    tcu.title = !c ? "dati con errori" : c.cu === null ? c.motivo : `c_u = (q_c − σv0)/N_k${c.cu_nkmax == null ? "" : "; tra parentesi il valore con N_k,max"} (Kulhawy & Mayne 1990, eq. 4-61)`;
    tcu.classList.toggle("non-calcolata", !c || c.cu === null);
    // N_k mancante su strati non coesivi: motivo solo nel suggerimento della cella, non nella colonna Avviso (evita avvisi ripetuti inutili)
    const muto = c && c.cu === null && c.nk_da_segnalare === false;
    riempiAvvisoCu(tr.querySelector("td.avviso-cu"), !c || muto ? "" : c.cu === null ? (p.letture[i]?.stato === "valida" ? c.motivo : "") : (c.avviso ?? ""));
  });
  const SB = errori.length ? null : cptmSabbieLetture(p);
  document.querySelectorAll("#cptm-letture tbody tr").forEach((tr, i) => {
    const x = SB?.righe[i];
    for (const [cls, k, mk, tit] of [["dr", "dr", "motivoDr", "Dr da q_c,E (Kulhawy & Mayne 1990, eq. 2-21c, p. 2-33; conversione Fig. B-5)"],
      ["phi", "phi", "motivoPhi", "φ′ da q_c,E (Kulhawy & Mayne 1990, Fig. 4-17, p. 4-19; conversione Fig. B-5)"], ["m", "M", "motivoM", ""]]) {
      const c = tr.querySelector(`td.${cls}`), v = x?.[k] ?? null;
      c.textContent = v === null ? "—" : f1(k === "dr" ? 100 * v : v);
      c.classList.toggle("non-calcolata", v === null);
      const passaggio = x?.qcE == null ? "" : ` · q_c,E = ${f1(x.qcE)} kPa (Fig. B-5)`;
      c.title = !x ? "dati con errori" : v === null ? (x[mk] ?? "") : k === "M"
        ? (x.via_M === "coesivi" ? `M = α·q_c meccanica, α = ${f2(x.alfa)} (eq. 6-14, p. 6-9)` : `M = α·q_c,E, α = ${f2(x.alfa)} dalla Fig. 5-16 (eq. 5-29, p. 5-20)${passaggio}`)
        : tit + passaggio;
    }
    riempiAvvisoCu(tr.querySelector("td.avviso-sabbie"), x?.avviso ?? "");
  });
  $("cptm-sabbie-dichiarazione").textContent = DICHIARAZIONE_CPTM_SABBIE;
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
  // c_u per strato (bozza): correla → aggrega, c_u dalle mediane, riepilogo in una riga
  const SC = errori.length ? [] : statisticheCuCptm(p);
  const nkStr = (id) => { const s = p.strati.find((x) => x.id === id); return s?.N_k == null ? "—" : mostra(s.N_k) + (s.N_k_max != null ? ` (${mostra(s.N_k_max)})` : ""); };
  const fcu = (d) => [String(d.n), f1(d.media), f1(d.mediana), d.n === 1 ? "non definita" : f1(d.s), f1(d.min), f1(d.max)];
  $("cptm-cu-statistiche").replaceChildren(el("table", { class: "stat" },
    el("thead", {}, el("tr", {}, ...["Strato", "Intervallo (m)", "Natura", "N_k (N_k,max)", "n", "c_u media", "c_u mediana", "s", "min", "max", "c_u dalle mediane di q_c e σv0", "c_u media con N_k,max"].map((h) => el("th", {}, h)))),
    el("tbody", {}, ...SC.map((x) => el("tr", {}, el("td", { class: "id" }, x.id), el("td", {}, `${fmt(x.z_da_m)}–${fmt(x.z_a_m)}`), el("td", {}, x.natura || "—"),
      el("td", {}, nkStr(x.id)), ...fcu(x.cu).map((v) => el("td", { class: "num" }, v)), el("td", { class: "num" }, f1(x.cu_da_mediane)), el("td", { class: "num" }, f1(x.cu_nkmax.media)))))));
  $("cptm-cu-riepilogo").replaceChildren(...SC.filter((x) => x.riepilogo).map((x) => el("li", {}, x.riepilogo)));
  $("cptm-cu-nota").textContent = NOTA_PERCORSI_CU;
  $("cptm-cu-dichiarazione").textContent = DICHIARAZIONE_CU_CPTM;
  $("cptm-tensioni-dichiarazione").textContent = CU ? CU.dichiarazioniTensioni.join(" ") : "";
  // strati coesivi senza N_k: segnalati in testa alla tabella, con il collegamento al campo
  const seg = errori.length ? [] : avvisiCuCptm(p).map((m) => ({ m, id: p.strati.find((s) => m.startsWith(`Strato ${s.id}${s.natura ? " – " : ":"}`))?.id }));
  $("cptm-cu-segnalazioni").replaceChildren(...seg.map(({ m, id }) => {
    const b = el("button", { type: "button", class: "collegamento" }, "vai al campo N_k");
    b.addEventListener("click", () => { const i = document.querySelector(`#strati input.nk[data-strato="${CSS.escape(id ?? "")}"]`); i?.scrollIntoView({ block: "center" }); i?.focus(); });
    return el("li", {}, m, " ", b);
  }));
  // avvisi non bloccanti
  const colonna = datiColonna(p);
  const av = errori.length ? [] : [...avvisiCptm(p), ...colonna.avvisi, ...CU.avvisiTensioni, ...(R.some((r) => r.assegnazione_stato === "a_cavallo") ? ["Letture a cavallo di un limite di strato senza scelta: escluse dalle statistiche."] : [])];
  $("cptm-avvisi").replaceChildren(...av.map((m) => el("li", {}, m)));
  // profilo
  $("cptm-profilo-messaggio").hidden = !errori.length; $("cptm-profilo").hidden = errori.length > 0;
  if (errori.length) return;
  if (!grafici) {
    grafici = ["qc", "fs", "rf", "cu"].map((id, k) => { const c = el("canvas", { "aria-label": `Profilo di ${["q_c", "f_s", "R_f", "c_u (bozza)"][k]} con la profondità` }); const box = el("div", { class: "cptm-pannello" }, c); $("cptm-profilo").append(box); return creaGraficoCptm(c, k === 0); });
  }
  const d = datiProfiloCptm(p);
  const pannelli = [...d.pannelli, pannelloCuCptm(p)];
  grafici.forEach((g, k) => aggiornaGraficoCptm(g, d, pannelli[k], k === 0 ? colonna : null));
  disegnaLegendaRetini($("cptm-colonna-legenda"), colonna.legenda);
}

// Colonna «Avviso c_u» compatta (stesso schema della DP): etichette brevi, testo completo nel suggerimento e nell'elenco apribile.
function riempiAvvisoCu(td, testo) {
  td.dataset.completo = testo; td.title = "";
  const { completi, brevi } = avvisiRiga(testo);
  if (!completi.length) { td.replaceChildren(); return; }
  td.title = completi.join("\n");
  td.replaceChildren(el("details", { class: "avv-det" },
    el("summary", {}, el("span", { class: "n", "aria-label": `${completi.length} ${completi.length === 1 ? "avviso" : "avvisi"}` }, String(completi.length)), " ", brevi.join(" · ")),
    el("ul", {}, ...completi.map((c) => el("li", {}, c)))));
}
