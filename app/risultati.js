// Sezione «Parametri stimati per strato (bozza)» (v1.0, scheda approvata il 15/12/2026, D1 ed E; impaginazione approvata di pari data):
// a sinistra il riquadro fisso delle impostazioni e dei metodi (solo lettura), al centro la sintesi per strato, a destra il profilo
// della grandezza scelta da un menu, con «Scarica PNG». Disegno soltanto: i dati vengono da modello/sintesi.js; nulla si salva.
import { baseProfilo, sintesiParametri, NOTA_SINTESI, INTESTAZIONE_QUADRO, INTESTAZIONE_SINTESI_BREVE, tabellaSintesi } from "../modello/sintesi.js";
import { datiColonna } from "../modello/colonna.js";
import { fmt } from "../modello/strati.js";
import { creaGraficoCptm, aggiornaGraficoCptm } from "./grafico.js";
import { PA } from "../moduli/cptm-sabbie.js";

const $ = (id) => document.getElementById(id);
const el = (t, a = {}, ...f) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) k === "class" ? (e.className = v) : e.setAttribute(k, v); e.append(...f); return e; };

/** Testi del riquadro «Impostazioni e metodi» (solo lettura). */
export function impostazioni(p) {
  const cptm = p.tipo_prova === "CPTM";
  return [["Tipo di prova", cptm ? "CPT a punta meccanica" : "Penetrometrica dinamica (DP)"],
    ["Unità dei dati", cptm ? (p.strumento.unita === "kg/cm2" ? "kg/cm²" : p.strumento.unita ?? "da scegliere") : "colpi, m, kg"],
    ["Unità dei risultati", "kPa, MPa, °, %"], ["pa", `${String(PA).replace(".", ",")} kPa (Kulhawy & Mayne 1990, p. 1-7)`],
    ["Tensioni", "AGI 1977, pp. 93 e 95"],
    // v1.0.2 (audit 4, M2/M3): i due valori di pa e la tolleranza unica sul passo
    ...(cptm ? [] : [["pa di C_N", "100 kPa (Youd, Idriss et al. 2001, p. 820)"]]),
    ["Tolleranza su passo e quote", "1 mm (convenzione dell'app)"],
    ...sintesiParametri(p).quadro.map(([g, , fonte]) => [g, fonte])];
}

let grafico = null, scelta = null;
export function aggiornaRisultati(p, errori) {
  const cont = $("sintesi"), imp = $("impostazioni"), sel = $("profilo-scelta-sel");
  imp.replaceChildren(el("h3", {}, "Impostazioni e metodi"), el("dl", {}, ...impostazioni(p).flatMap(([k, v]) => [el("dt", {}, k), el("dd", {}, v)])));
  if (errori.length || !(p.letture ?? []).length) {
    cont.replaceChildren(el("p", { class: "avv" }, "Sintesi disponibile quando ci sono letture e i dati non hanno errori (vedi Controlli)."));
    $("quadro-box").replaceChildren();
    $("profilo-scelta").hidden = true; return;
  }
  const S = sintesiParametri(p);
  // v1.0.1: sintesi a 8 colonne raggruppata per strato; motivi e avvisi in una riga di nota apribile con un clic
  const nCol = INTESTAZIONE_SINTESI_BREVE.length + 1;
  const corpo = tabellaSintesi(S).flatMap((g) => {
    const tit = el("th", { colspan: String(nCol) }, g.titolo);
    const righe = [el("tr", { class: "strato-tit" }, tit)];
    for (const r of g.righe) {
      const nAvv = r.avvisi.length, nMot = r.motivi.length;
      const cella = el("td", {});
      const riga = el("tr", {}, ...r.celle.map((c, i) => el("td", { class: i ? "num" : "" }, c)), cella);
      righe.push(riga);
      if (nAvv || nMot) {
        const nota = el("tr", { class: "nota" }, el("td", { colspan: String(nCol) },
          ...(nMot ? [el("strong", {}, "Motivi dei «—»"), el("ul", {}, ...r.motivi.map((t) => el("li", {}, t)))] : []),
          ...(nAvv ? [el("strong", {}, "Avvisi"), el("ul", {}, ...r.avvisi.map((t) => el("li", {}, t)))] : [])));
        nota.hidden = true;
        const btn = el("button", { type: "button", class: "note", "aria-expanded": "false",
          title: "Mostra o nasconde motivi dei «—» e avvisi delle letture" }, [nAvv ? `⚠ ${nAvv}` : "", nMot ? `— ${nMot}` : ""].filter(Boolean).join(" · "));
        btn.addEventListener("click", () => { nota.hidden = !nota.hidden; btn.setAttribute("aria-expanded", String(!nota.hidden)); });
        cella.append(btn); righe.push(nota);
      }
    }
    return righe;
  });
  cont.replaceChildren(el("table", { class: "stat sintesi" },
    el("thead", {}, el("tr", {}, ...INTESTAZIONE_SINTESI_BREVE.map((h, i) => el("th", { class: i ? "num" : "" }, h)), el("th", {}, "Note"))),
    el("tbody", {}, ...corpo)),
    el("p", { class: "guida" }, NOTA_SINTESI));
  $("quadro-box").replaceChildren(el("h3", {}, "Quadro delle correlazioni"),
    el("table", { class: "stat" }, el("thead", {}, el("tr", {}, ...INTESTAZIONE_QUADRO.map((h) => el("th", {}, h)))),
      el("tbody", {}, ...S.quadro.map((r) => el("tr", {}, ...r.map((c) => el("td", {}, c)))))));
  // profilo a scelta
  $("profilo-scelta").hidden = false;
  const ids = S.profili.map((x) => x.id);
  if (!ids.includes(scelta)) scelta = ids[0];
  if (sel.options.length !== ids.length || [...sel.options].some((o, i) => o.value !== ids[i])) {
    sel.replaceChildren(...S.profili.map((x) => el("option", { value: x.id }, x.etichetta)));
  }
  sel.value = scelta;
  sel.onchange = () => { scelta = sel.value; aggiornaRisultati(p, errori); };
  const pr = S.profili.find((x) => x.id === scelta);
  const base = baseProfilo(p); // asse z, strati e falda comuni
  if (!grafico) grafico = creaGraficoCptm($("profilo-scelta-tela"), true);
  aggiornaGraficoCptm(grafico, base, pr, datiColonna(p));
  $("profilo-scelta-vuoto").hidden = pr.punti.some((q) => q !== null);
  $("profilo-png").onclick = () => { const a = document.createElement("a"); a.href = grafico.toBase64Image("image/png");
    a.download = `${(p.id || "prova").replace(/[^\p{L}\p{N}_-]+/gu, "_")}_${scelta}_bozza.png`; a.click(); };
}
export const graficoScelta = () => grafico;
