import { nuovaProva, valida, serializza, deserializza, STATI_LETTURA, SOGLIE_PREDEFINITE } from "../modello/prova.js";
import { statisticheStrati } from "../modello/statistiche.js";
import { colonneVisibili } from "../modello/colonne.js";
import { leggiLetture } from "../importa/incolla.js";
import { assegnaLetture, eliminaStrato, nuovoIdStrato, fmt } from "../modello/strati.js";
import { datiProfilo } from "../modello/profilo.js";
import { creaGrafico, aggiornaGrafico, disegnaLegenda, disegnaLegendaRetini } from "./grafico.js";
import { datiColonna, DICHIARAZIONE_RETINI } from "../modello/colonna.js";
import { rpdLetture, AVVERTENZA, DICHIARAZIONI } from "../moduli/rpd.js";
import { tensioniLetture } from "../moduli/tensioni.js";
import { calcolaBeta, DICITURA_BETA, RIFERIMENTI_BETA } from "../moduli/beta.js";
import { nsptEqLetture, DICITURA_NSPT_EQ, RIFERIMENTI_NSPT_EQ } from "../moduli/nspteq.js";
import { cnLetture, DICHIARAZIONE_CN } from "../moduli/cn.js";
import { n60eLetture, DICHIARAZIONE_N60E, ORIGINI_ER } from "../moduli/n60e.js";
import { n160eLetture, DICHIARAZIONE_N160E } from "../moduli/n160e.js";
import { statisticheRpdStrati } from "../modello/statistiche.js";
import { datiStampa } from "../modello/stampa.js";
import { costruisciStampa } from "./stampa.js";
import { impostaRivestimento, impostaStato, nuovaLettura } from "../modello/letture.js";
import { CHIAVE_BOZZA, scriviBozza, leggiBozza, eVuota } from "../modello/bozza.js";

let p = nuovaProva();
const memoria = new WeakMap(); // N, Nr e assegnazione ricordati per lettura (B01, B02): solo sessione, mai salvati
const $ = (id) => document.getElementById(id);
const el = (t, a = {}, ...f) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) k === "class" ? (e.className = v) : e.setAttribute(k, v); e.append(...f); return e; };

// Numeri con virgola decimale; stringa vuota = non fornito (null).
const leggiNum = (s) => { const t = String(s).trim().replace(",", "."); if (t === "") return null; const n = Number(t); return Number.isFinite(n) ? n : NaN; };
const mostra = (v) => (v === null || v === undefined ? "" : String(v).replace(".", ","));

const CLASSI = ["", "DPL", "DPM", "DPH", "DPSH-A", "DPSH-B"];
const PRESET_AGI = { classe: null, preset: "AGI 1977", m_maglio_kg: 73, h_caduta_m: 0.75, A_punta_m2: Math.PI / 4 * 0.0508 ** 2,
  angolo_punta_deg: 60, passo_m: 0.3, m_aste_per_m_kg_m: 4.6 };
const AVVISO_AGI = "Preset storico AGI 1977 (§8.2): maglio 73 kg, caduta 75 cm, punta 60° diametro 50,8 mm, aste 4,6 kg/m, passo 30 cm. I valori sono modificabili. Secondo AGI 1977 i risultati con punta conica si interpretano solo in base a esperienze locali e la validità delle correlazioni SPT non è generalmente provata.";

function campo(etichetta, valore, onInput, opz = {}) {
  const i = el("input", { type: "text", inputmode: opz.testo ? "text" : "decimal", value: valore ?? "" });
  i.addEventListener("input", () => { onInput(i.value); controlla(); });
  return el("label", {}, etichetta, i);
}
function numCampo(etichetta, obj, chiave, unita) {
  return campo(`${etichetta}${unita ? " (" + unita + ")" : ""}`, mostra(obj[chiave]), (v) => { obj[chiave] = leggiNum(v); });
}

function disegnaProva() {
  const c = $("prova"); c.replaceChildren(
    campo("Cantiere", p.cantiere, (v) => (p.cantiere = v), { testo: true }),
    campo("Identificativo prova", p.id, (v) => (p.id = v), { testo: true }),
    campo("Data della prova", p.data_prova, (v) => (p.data_prova = v), { testo: true }));
}

function disegnaStrumento() {
  const s = p.strumento, c = $("strumento");
  const sel = el("select", {}, ...CLASSI.map((k) => el("option", { value: k }, k || "— non indicata —")));
  sel.value = s.classe ?? ""; sel.addEventListener("change", () => { s.classe = sel.value || null; controlla(); });
  const pre = el("button", { type: "button" }, "Applica preset AGI 1977");
  pre.addEventListener("click", () => { Object.assign(s, PRESET_AGI); disegnaTutto(); }); // B07: classe «non indicata» (PRESET_AGI.classe = null)
  const chk = el("input", { type: "checkbox" }); chk.checked = s.rivestimento_usato;
  chk.addEventListener("change", () => {
    impostaRivestimento(p, chk.checked, memoria); // B01: Nr ricordati per lettura, mai 0 inventato
    disegnaTutto();
  });
  c.replaceChildren(
    el("label", {}, "Classe", sel),
    numCampo("Massa del maglio", s, "m_maglio_kg", "kg"),
    numCampo("Altezza di caduta", s, "h_caduta_m", "m"),
    numCampo("Area della punta", s, "A_punta_m2", "m²"),
    numCampo("Angolo della punta", s, "angolo_punta_deg", "°"),
    numCampo("Passo di misura", s, "passo_m", "m"),
    numCampo("Massa aste per metro", s, "m_aste_per_m_kg_m", "kg/m"),
    numCampo("Lunghezza di un'asta", s, "lunghezza_aste_m", "m"), // nome interno invariato (decisione del 02/12/2026)
    numCampo("Massa incudine e guida", s, "m_incudine_guida_kg", "kg"),
    ...campiER(s),
    el("label", { class: "chk" }, chk, "Prova eseguita con rivestimento"),
    ...(s.rivestimento_usato ? [numCampo("Caduta sul rivestimento H′", s, "H_rivestimento_m", "m")] : []),
    el("div", {}, pre));
  const av = $("avviso-preset"); av.hidden = s.preset !== "AGI 1977"; av.textContent = AVVISO_AGI;
}

// E_R del penetrometro DP (v0.3, bozza; specifica approvata il 09/12/2026): dato obbligatorio per N60,E, senza default,
// con origine e motivazione; si salva come input.
function campiER(s) {
  const sel = el("select", {}, el("option", { value: "" }, "— non indicata —"), ...ORIGINI_ER.map((k) => el("option", { value: k }, k)));
  sel.value = s.E_R_origine ?? "";
  sel.addEventListener("change", () => { s.E_R_origine = sel.value || null; controlla(); });
  return [numCampo("Rapporto energetico E_R", s, "E_R_percento", "%"),
    el("label", {}, "Origine di E_R", sel),
    campo("Motivazione di E_R", s.E_R_motivazione ?? "", (v) => { s.E_R_motivazione = v; }, { testo: true })];
}

// Colonna «Strato» (sola lettura; menu solo per le letture a cavallo di un limite di strato).
const nomeStrato = (id) => { const s = p.strati.find((x) => x.id === id); return s ? `${id}${s.natura ? " – " + s.natura : ""}` : id; };
function cellaStrato(r, riga) {
  const td = el("td", { class: "strato" });
  if (!riga || riga.stato_assegnazione === "non_applicabile") { td.append("—"); return td; }
  // tratto della lettura (dalla riga precedente di qualunque stato, o dal fondo del preforo, a z): solo visualizzazione,
  // calcolato a ogni disegno e mai salvato. Non definito: «—»; lunghezza nulla: «0,0 m».
  const tratto = () => el("span", { class: "tratto" }, riga.z_inizio === null ? "—"
    : Math.abs(riga.z_fine - riga.z_inizio) <= 1e-9 ? "0,0 m" : `${fmt(riga.z_inizio)}–${fmt(riga.z_fine)} m`);
  if (riga.stato_assegnazione === "assegnata") { td.append(nomeStrato(riga.strato), tratto()); return td; }
  if (riga.stato_assegnazione === "non_assegnata") { td.append(el("span", { class: "avv" }, "non assegnata"), tratto()); return td; }
  const sel = el("select", { class: riga.stato_assegnazione === "a_cavallo" ? "da-scegliere" : "", title: `Tratto ${mostra(riga.z_inizio)}–${mostra(riga.z_fine)} m a cavallo di un limite di strato` },
    el("option", { value: "" }, "a cavallo: scegliere…"),
    ...riga.opzioni.map((o) => el("option", { value: o.id }, `${o.posizione}: ${nomeStrato(o.id)}`)),
    el("option", { value: "esclusa" }, "esclusa"));
  sel.value = riga.stato_assegnazione === "esclusa" ? "esclusa" : riga.stato_assegnazione === "scelta" ? riga.strato : "";
  sel.addEventListener("change", () => { r.assegnazione = sel.value || null; aggiornaColonnaStrato(); controlla(); });
  td.append(sel, tratto()); return td;
}
function aggiornaColonnaStrato() {
  const righe = assegnaLetture(p).righe;
  document.querySelectorAll("#letture tbody tr").forEach((tr, i) => tr.querySelector("td.strato").replaceWith(cellaStrato(p.letture[i], righe[i])));
}

function disegnaLetture() {
  const cols = colonneVisibili(p).filter((c) => ["z", "N", "Nr"].includes(c.id));
  const intest = { z: "Profondità z (m)", N: p.strumento.rivestimento_usato ? "Np (colpi punta)" : "N (colpi)", Nr: "Nr (colpi rivestimento)" };
  const conRpd = colonneVisibili(p).some((c) => c.id === "R_pd");
  const conNspt = colonneVisibili(p).some((c) => c.id === "N_SPT_eq");
  const colTens = colonneVisibili(p).filter((c) => COLONNE_TENSIONI.includes(c.id));
  const conCn = colonneVisibili(p).some((c) => c.id === "C_N");
  const conN60e = colonneVisibili(p).some((c) => c.id === "N60_E");
  const conN160e = colonneVisibili(p).some((c) => c.id === "N1_60_E");
  const t = el("table", {}, el("thead", {}, el("tr", {}, ...cols.map((c) => el("th", {}, intest[c.id])), el("th", {}, "Stato"), el("th", {}, "Strato"),
    ...colTens.map((c) => el("th", { class: "num" }, c.etichetta)),
    ...(conCn ? [el("th", { class: "num" }, "C_N (bozza)")] : []),
    ...(conRpd ? [el("th", { class: "num" }, "R_pd (MPa) – bozza")] : []),
    ...(conNspt ? [el("th", { class: "num" }, "N_SPT,eq (energia teorica, bozza)")] : []),
    ...(conN60e ? [el("th", { class: "num" }, "N60,E (bozza)")] : []),
    ...(conN160e ? [el("th", { class: "num" }, "(N1)60,E (bozza)")] : []), el("th", {}, ""))));
  const tb = el("tbody");
  const ass = assegnaLetture(p).righe;
  p.letture.forEach((r, i) => {
    const cella = (chiave, intero) => {
      const inp = el("input", { type: "text", inputmode: "decimal", class: "num", value: mostra(r[chiave]) });
      inp.disabled = chiave !== "z" && r.stato !== "valida";
      inp.addEventListener("input", () => { const n = leggiNum(inp.value); r[chiave] = intero && n !== null && !Number.isInteger(n) ? NaN : n; aggiornaColonnaStrato(); controlla(); });
      return el("td", {}, inp);
    };
    const st = el("select", {}, ...STATI_LETTURA.map((k) => el("option", { value: k }, k)));
    st.value = r.stato;
    st.addEventListener("change", () => {
      impostaStato(p, r, st.value, memoria); // B02: N, Nr e assegnazione ricordati, mai 0 inventato
      disegnaLetture(); controlla();
    });
    const del = el("button", { type: "button", class: "x", title: "Elimina riga" }, "×");
    del.addEventListener("click", () => { p.letture.splice(i, 1); disegnaLetture(); controlla(); });
    tb.append(el("tr", {}, ...cols.map((c) => cella(c.id === "z" ? "z_m" : c.id, c.id !== "z")), el("td", {}, st), cellaStrato(r, ass[i]),
      ...colTens.map((c) => el("td", { class: "tens num", "data-k": c.id })), // riempite da controlla()
      ...(conCn ? [el("td", { class: "cn num" })] : []), // C_N riempito da controlla()
      ...(conRpd ? [el("td", { class: "rpd" })] : []), // R_pd riempita da controlla()
      ...(conNspt ? [el("td", { class: "nspt num" })] : []), // N_SPT,eq riempito da controlla()
      ...(conN60e ? [el("td", { class: "n60e num" })] : []), // N60,E riempito da controlla()
      ...(conN160e ? [el("td", { class: "n160e num" })] : []), el("td", {}, del))); // (N1)60,E riempito da controlla()
  });
  t.append(tb); $("letture").replaceChildren(t);
}

function disegnaStrati() {
  const t = el("table", {}, el("thead", {}, el("tr", {}, ...["Strato", "Da (m)", "A (m)", "Natura del terreno", "γ (kN/m³)", "γsat (kN/m³)", ""].map((h) => el("th", {}, h)))));
  const tb = el("tbody");
  p.strati.forEach((s, i) => {
    const n = (k) => { const inp = el("input", { type: "text", inputmode: "decimal", class: "num", value: mostra(s[k]) }); inp.addEventListener("input", () => { s[k] = leggiNum(inp.value); aggiornaColonnaStrato(); controlla(); }); return el("td", {}, inp); };
    const nat = el("input", { type: "text", value: s.natura }); nat.addEventListener("input", () => { s.natura = nat.value; aggiornaColonnaStrato(); controlla(); });
    const del = el("button", { type: "button", class: "x", title: "Elimina strato" }, "×");
    del.addEventListener("click", () => {
      const k = eliminaStrato(p, s.id);
      notifiche = k ? [`Strato ${s.id} eliminato: ${k === 1 ? "1 lettura che lo indicava è tornata" : k + " letture che lo indicavano sono tornate"} senza scelta.`] : [];
      disegnaStrati(); disegnaLetture(); controlla();
    });
    tb.append(el("tr", {}, el("td", { class: "id" }, s.id), n("z_da_m"), n("z_a_m"), el("td", {}, nat), n("gamma_kN_m3"), n("gamma_sat_kN_m3"), el("td", {}, del)));
  });
  t.append(tb); $("strati").replaceChildren(t);
  // «Falda non rilevata» (v0.2, 08/12/2026): u0 = 0 su tutta la verticale; esclude la quota.
  const quota = numCampo("Quota della falda dal piano campagna", p.falda, "quota_m", "m");
  const nr = el("input", { type: "checkbox", id: "falda-non-rilevata" });
  nr.checked = p.falda.non_rilevata === true;
  quota.querySelector("input").disabled = nr.checked;
  nr.addEventListener("change", () => { p.falda.non_rilevata = nr.checked; if (nr.checked) p.falda.quota_m = null; disegnaStrati(); controlla(); });
  $("falda").replaceChildren(quota, el("label", { class: "chk" }, nr, " Falda non rilevata entro la profondità della prova"));
}

// Statistiche per strato (specifica approvata il 02/12/2026): solo visualizzazione, nulla si salva.
const f1 = (x) => (x === null ? "—" : x.toFixed(1).replace(".", ","));
function disegnaSoglie() {
  p.impostazioni_statistiche ??= { ...SOGLIE_PREDEFINITE };
  const s = p.impostazioni_statistiche;
  const c = (etichetta, k) => campo(etichetta, mostra(s[k]), (v) => { s[k] = leggiNum(v); });
  $("soglie").replaceChildren(
    c("Soglia «statistiche poco rappresentative» (n <)", "soglia_poco_rappresentative"),
    c("Soglia «numero di letture limitato» (n <)", "soglia_limitato"));
}
function disegnaStatistiche(errori) {
  if (errori.length) {
    $("stat-tabella").replaceChildren(el("p", { class: "avv" }, "Statistiche disponibili quando i dati non hanno errori (vedi Controlli)."));
    $("stat-esclusioni").textContent = ""; $("stat-istogrammi").replaceChildren(); return;
  }
  const st = statisticheStrati(p);
  if (!st.strati.length) {
    $("stat-tabella").replaceChildren(el("p", { class: "avv" }, "Nessuno strato dichiarato."));
    $("stat-istogrammi").replaceChildren();
  } else {
    const intest = ["Strato", "Intervallo (m)", "Natura", "n", "Media", "Mediana", "s", "Min", "Max", "Avviso"];
    $("stat-tabella").replaceChildren(el("table", { class: "stat" },
      el("thead", {}, el("tr", {}, ...intest.map((h) => el("th", {}, h)))),
      el("tbody", {}, ...st.strati.map((x) => el("tr", {},
        el("td", {}, x.id), el("td", {}, `${fmt(x.z_da_m)}–${fmt(x.z_a_m)}`), el("td", {}, x.natura || "—"),
        el("td", { class: "num" }, String(x.n)), el("td", { class: "num" }, f1(x.media)), el("td", { class: "num" }, f1(x.mediana)),
        el("td", { class: "num" }, x.n === 1 ? "non definita" : f1(x.s)),
        el("td", { class: "num" }, x.min ?? "—"), el("td", { class: "num" }, x.max ?? "—"),
        el("td", { class: "avv" }, x.avviso ?? ""))))));
    $("stat-istogrammi").replaceChildren(...st.strati.filter((x) => x.istogramma).map((x) => {
      const h = x.istogramma, top = Math.max(...h.classi.map((k) => k.conteggio));
      return el("div", { class: "isto" },
        el("h4", {}, `Strato ${x.id}${x.natura ? " – " + x.natura : ""}: istogramma di N, classi di ampiezza ${h.ampiezza} ${h.ampiezza === 1 ? "colpo" : "colpi"}`),
        ...h.classi.map((k) => {
          const barra = el("span", { class: "barra" }); barra.style.width = `${(k.conteggio / top) * 100}%`; // CSSOM: ammesso dalla CSP
          return el("div", { class: "riga-isto" }, el("span", { class: "classe" }, h.ampiezza === 1 ? String(k.da) : `${k.da}–${k.a}`),
            el("span", { class: "fondo" }, barra), el("span", { class: "conteggio" }, String(k.conteggio)));
        }));
    }));
  }
  const e = st.esclusioni;
  $("stat-esclusioni").textContent = `Letture escluse dalle statistiche: a cavallo ${e.a_cavallo} · escluse ${e.esclusa} · non assegnate ${e.non_assegnata} · preforo ${e.preforo} · rifiuto ${e.rifiuto} · mancanti ${e.mancante}.`;
}

let notifiche = []; // avvisi di un'azione (es. eliminazione di uno strato), fino all'azione successiva dello stesso tipo
function controlla() {
  scriviBozzaLocale();
  const e = valida(p).concat(p.letture.some((r) => Number.isNaN(r.z_m) || Number.isNaN(r.N) || Number.isNaN(r.Nr)) ? ["valore numerico non leggibile in una lettura"] : []);
  const ul = $("errori");
  ul.replaceChildren(...(e.length ? e.map((m) => el("li", {}, m)) : [el("li", { class: "ok" }, "Nessun errore nei dati inseriti.")]));
  // avvisi su strati e assegnazione: non bloccanti, mostrati quando i dati sono senza errori
  const rpd = e.length ? null : rpdLetture(p);
  const ten = e.length ? null : tensioniLetture(p);
  const a = notifiche.concat(e.length ? [] : assegnaLetture(p).avvisi, e.length ? [] : datiColonna(p).avvisi, ten ? ten.avvisi : [], rpd && colonneVisibili(p).some((c) => c.id === "R_pd") ? rpd.avvisi : []);
  $("avvisi").replaceChildren(...a.map((m) => el("li", {}, m)));
  $("titolo-avvisi").hidden = !a.length;
  if (!e.length && p.letture.length) $("stampa-messaggio").hidden = true;
  disegnaStatistiche(e);
  disegnaProfilo(e);
  aggiornaColonnaRpd(rpd);
  aggiornaColonneTensioni(ten);
  aggiornaColonnaNspt(e.length ? null : nsptEqLetture(p));
  aggiornaColonnaCn(e.length ? null : cnLetture(p));
  aggiornaColonnaN60e(e.length ? null : n60eLetture(p));
  aggiornaColonnaN160e(e.length ? null : n160eLetture(p));
  disegnaRpd(e);
  disegnaBeta();
}

// β di normalizzazione energetica DP/SPT (bozza, specifica approvata il 08/12/2026): un valore per prova,
// dai soli dati dello strumento; solo interfaccia, mai salvato né stampato.
const virgola = (x, c) => x.toFixed(c).replace(".", ",");
function disegnaBeta() {
  const b = calcolaBeta(p.strumento);
  const esito = b.ok
    ? el("p", {}, `β = ${virgola(b.beta, 3)} (bozza) · lavoro specifico nominale per colpo: DP ${virgola(b.lavoro_DP_kJ_m2, 1)} kJ/m² ` +
        `su passo ${virgola(p.strumento.passo_m, 2)} m; SPT di riferimento ${virgola(b.lavoro_SPT_kJ_m2, 1)} kJ/m² su 0,30 m`)
    : el("p", {}, `β non calcolata (${b.motivo})`);
  $("beta").replaceChildren(esito, el("ul", {}, el("li", {}, DICITURA_BETA), ...RIFERIMENTI_BETA.map((r) => el("li", {}, r))));
}

// N_SPT,eq dichiarato da β (bozza, specifica approvata il 08/12/2026): energia teorica, non N60; un decimale,
// nessun arrotondamento all'intero; solo interfaccia, mai salvato né stampato.
function aggiornaColonnaNspt(ns) {
  document.querySelectorAll("#letture tbody tr").forEach((tr, i) => {
    const td = tr.querySelector("td.nspt"); if (!td) return;
    const x = ns?.righe[i], v = x?.valore ?? null;
    td.textContent = v === null ? "—" : virgola(v, 1);
    td.title = !x ? "dati con errori" : v === null ? x.motivo : "";
    td.classList.toggle("non-calcolata", v === null);
  });
  const vis = colonneVisibili(p).some((c) => c.id === "N_SPT_eq");
  $("nspteq-dichiarazione").hidden = !vis;
  $("nspteq-dichiarazione").replaceChildren(...(vis ? [el("span", {}, DICITURA_NSPT_EQ), " ", el("span", {}, RIFERIMENTI_NSPT_EQ.join(" "))] : []));
}

// Tensioni verticali per lettura (specifica approvata il 08/12/2026): kPa, un decimale; nulla si salva.
const COLONNE_TENSIONI = ["sigma_v0", "u0", "sigma_v0_eff"];
function aggiornaColonneTensioni(ten) {
  document.querySelectorAll("#letture tbody tr").forEach((tr, i) => tr.querySelectorAll("td.tens").forEach((td) => {
    const x = ten?.righe[i], v = x ? x[td.dataset.k] : null;
    td.textContent = v === null || v === undefined ? "—" : v.toFixed(1).replace(".", ",");
    td.title = !x ? "dati con errori" : v === null ? (x.motivo ?? (td.dataset.k === "sigma_v0" ? "" : "falda non dichiarata")) : "";
    td.classList.toggle("non-calcolata", v === null || v === undefined);
  }));
  $("tensioni-dichiarazione").textContent = ten ? ten.dichiarazioni.join(" ") : "";
}

// R_pd per lettura e per strato (specifica approvata il 02/12/2026): voce bozza, solo interfaccia; nulla si salva.
const f2 = (x) => (x === null ? "—" : x.toFixed(2).replace(".", ","));
function cellaRpd(x) {
  const td = el("td", { class: "rpd" });
  if (!x) { td.classList.add("non-calcolata"); td.append(el("span", { class: "valore" }, "—"), el("span", { class: "tratto" }, "dati con errori")); return td; }
  if (x.codice !== "calcolata") { td.classList.add("non-calcolata"); td.append(el("span", { class: "valore" }, "—"), el("span", { class: "tratto" }, x.motivo)); return td; }
  td.title = `r_d ${f2(x.rd / 1e6)} MPa · e ${String(Math.round(x.e * 1e5) / 1e5).replace(".", ",")} m/colpo · ${x.n_aste} ${x.n_aste === 1 ? "asta" : "aste"}`;
  td.append(el("span", { class: "valore" }, f2(x.qd / 1e6)), el("span", { class: "tratto" }, `Δ ${fmt(x.Delta)} m · m′ ${x.mPrime.toFixed(1).replace(".", ",")} kg`));
  return td;
}
function aggiornaColonnaRpd(rpd) {
  document.querySelectorAll("#letture tbody tr").forEach((tr, i) => tr.querySelector("td.rpd")?.replaceWith(cellaRpd(rpd?.righe[i])));
}
function disegnaRpd(errori) {
  $("s-rpd").hidden = !colonneVisibili(p).some((c) => c.id === "R_pd");
  $("rpd-dichiarazioni").replaceChildren(el("p", {}, AVVERTENZA), el("ul", {}, ...DICHIARAZIONI.map((d) => el("li", {}, d))));
  if (errori.length) {
    $("rpd-tabella").replaceChildren(el("p", { class: "avv" }, "R_pd per strato disponibili quando i dati non hanno errori (vedi Controlli)."));
    $("rpd-esclusioni").textContent = ""; return;
  }
  const st = statisticheRpdStrati(p);
  if (!st.strati.length) $("rpd-tabella").replaceChildren(el("p", { class: "avv" }, "Nessuno strato dichiarato."));
  else {
    const intest = ["Strato", "Intervallo (m)", "Natura", "n", "Media ± s (MPa)", "Mediana", "Min", "Max", "N = 0", "Avviso"];
    const sintesi = (x) => x.n === 0 ? "—" : x.n === 1 ? `${f2(x.media)} (s non definita)` : `${f2(x.media)} ± ${f2(x.s)}`;
    $("rpd-tabella").replaceChildren(el("table", { class: "stat" },
      el("thead", {}, el("tr", {}, ...intest.map((h) => el("th", {}, h)))),
      el("tbody", {}, ...st.strati.map((x) => el("tr", {},
        el("td", {}, x.id), el("td", {}, `${fmt(x.z_da_m)}–${fmt(x.z_a_m)}`), el("td", {}, x.natura || "—"),
        el("td", { class: "num" }, String(x.n)), el("td", { class: "num" }, sintesi(x)), el("td", { class: "num" }, f2(x.mediana)),
        el("td", { class: "num" }, f2(x.min)), el("td", { class: "num" }, f2(x.max)), el("td", { class: "num" }, String(x.n_N0)),
        el("td", { class: "avv" }, [x.avviso, x.avviso_N0].filter(Boolean).join("; ")))))));
  }
  const e = st.esclusioni;
  $("rpd-esclusioni").textContent = `Letture senza R_pd per strato: a cavallo ${e.a_cavallo} · escluse ${e.esclusa} · non assegnate ${e.non_assegnata} · ` +
    `preforo ${e.preforo} · rifiuto ${e.rifiuto} · mancanti ${e.mancante} · tratto nullo o non definito ${e.tratto} · ` +
    `N = 0: ${e.N0} · Δ diverso dal passo: ${e.passo} · dati dello strumento mancanti: ${e.dati}.`;
}

// Profilo N/profondità (specifica approvata il 02/12/2026): grafico creato una sola volta, aggiornato insieme
// alle statistiche, sospeso quando i dati hanno errori. Nulla si salva.
let grafico = null;
function disegnaProfilo(errori) {
  $("profilo-messaggio").hidden = !errori.length; $("profilo-contenitore").hidden = errori.length > 0;
  if (errori.length) { $("profilo-nota").hidden = true; return; }
  grafico ??= creaGrafico($("profilo-grafico"));
  const d = datiProfilo(p), col = datiColonna(p);
  aggiornaGrafico(grafico, d, col);
  disegnaLegendaRetini($("colonna-legenda"), col.legenda);
  const fuori = d.falda && !d.falda.nel_grafico;
  $("profilo-nota").hidden = !fuori;
  $("profilo-nota").textContent = fuori ? `Falda a ${fmt(d.falda.quota)} m dal piano campagna, sotto il fondo dell'asse (${d.asseY.max} m).` : "";
}
disegnaLegenda($("profilo-legenda"));
$("colonna-dichiarazione").textContent = DICHIARAZIONE_RETINI;

function aggiungiLettura() {
  p.letture.push(nuovaLettura(p)); // B09: N vuoto da inserire, mai 0 inventato
  disegnaLetture(); controlla();
  document.querySelector("#letture tbody tr:last-child td:nth-child(2) input")?.focus();
}
function aggiungiStrato() {
  const ult = p.strati.at(-1);
  p.strati.push({ id: nuovoIdStrato(p.strati), z_da_m: ult ? ult.z_a_m : 0, z_a_m: null, natura: "", gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "" });
  disegnaStrati(); controlla();
}

function disegnaTutto() { disegnaProva(); disegnaStrumento(); disegnaLetture(); disegnaStrati(); disegnaSoglie(); controlla(); if (!$("import").hidden) anteprima(); }

// Importazione da Excel/CSV (specifica approvata il 02/12/2026): anteprima, poi sostituzione delle letture.
let esitoImport = null;
function anteprima() {
  const riv = p.strumento.rivestimento_usato;
  $("import-guida").textContent = `Colonne in quest'ordine: profondità z (m), ${riv ? "Np (colpi punta), Nr (colpi rivestimento)" : "N (colpi)"}. ` +
    "Separatore tabulatore (incolla da Excel) o «;»; virgola o punto decimale; prima riga di intestazione facoltativa. " +
    "Nella colonna dei colpi: numero intero, vuoto = mancante, P = preforo, R = rifiuto.";
  $("import-conferma").hidden = true;
  const testo = $("import-testo").value;
  esitoImport = testo.trim() ? leggiLetture(testo, p) : null;
  const e = esitoImport?.errori ?? [];
  $("import-errori").replaceChildren(...e.map((x) => el("li", {}, (x.riga ? `Riga ${x.riga}: ` : "") + x.messaggio)));
  const L = esitoImport?.letture ?? [];
  $("import-anteprima").replaceChildren(...(L.length ? [el("table", {},
    el("thead", {}, el("tr", {}, ...["z (m)", riv ? "Np" : "N", ...(riv ? ["Nr"] : []), "Stato"].map((h) => el("th", {}, h)))),
    el("tbody", {}, ...L.map((r) => el("tr", {}, el("td", { class: "num" }, mostra(r.z_m)), el("td", { class: "num" }, mostra(r.N)),
      ...(riv ? [el("td", { class: "num" }, mostra(r.Nr))] : []), el("td", {}, r.stato)))))] : []));
  const b = $("import-esegui");
  b.disabled = !L.length || e.length > 0;
  b.textContent = L.length && !e.length ? `Importa ${L.length} letture${esitoImport.intestazione ? " (intestazione saltata)" : ""}` : "Importa";
}
function chiudiImport() { $("import").hidden = true; $("import-testo").value = ""; esitoImport = null; }
function eseguiImport() {
  if (!esitoImport || esitoImport.errori.length) return;
  const conf = $("import-conferma");
  if (p.letture.length && conf.hidden) {
    conf.hidden = false;
    conf.textContent = `Le ${p.letture.length} letture presenti saranno sostituite da ${esitoImport.letture.length} letture importate. Premi di nuovo per confermare.`;
    $("import-esegui").textContent = "Conferma sostituzione";
    return;
  }
  p.letture = esitoImport.letture;
  chiudiImport(); disegnaLetture(); controlla();
}
$("apri-import").addEventListener("click", () => { $("import").hidden = false; anteprima(); $("import-testo").focus(); });
$("import-testo").addEventListener("input", anteprima);
$("import-esegui").addEventListener("click", eseguiImport);
$("import-annulla").addEventListener("click", chiudiImport);
$("import-scegli").addEventListener("click", () => $("import-file").click());
$("import-file").addEventListener("change", async (ev) => {
  const f = ev.target.files[0]; if (!f) return;
  $("import-testo").value = await f.text(); anteprima(); ev.target.value = "";
});

$("agg-lettura").addEventListener("click", aggiungiLettura);
$("agg-strato").addEventListener("click", aggiungiStrato);
$("apri").addEventListener("click", () => $("file").click());
$("file").addEventListener("change", async (ev) => {
  const f = ev.target.files[0]; if (!f) return;
  try { p = deserializza(await f.text()); notifiche = []; segnaSalvata(); nascondiBozza(); disegnaTutto(); } catch (x) { $("errori").replaceChildren(el("li", {}, x.message)); }
  ev.target.value = "";
});
$("salva").addEventListener("click", () => {
  const e = valida(p); if (e.length) { controlla(); return; }
  const a = el("a", { href: URL.createObjectURL(new Blob([serializza(p)], { type: "application/json" })), download: (p.id || "prova") + ".soilsite.json" });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  segnaSalvata(); scriviBozzaLocale();
});

// Stampa A4 (specifica approvata il 02/12/2026): documento costruito a ogni stampa, R_pd esclusa, nulla salvato.
// Il numero di allegato è facoltativo e non entra nel file. Con errori nei dati la stampa è bloccata con il motivo.
let ultimaColonnaStampa = null; // posizione della colonna nell'immagine stampata (per i controlli)
function preparaStampa() {
  const d = datiStampa(p, { allegato: $("stampa-allegato").value, avvisoPreset: p.strumento.preset === "AGI 1977" ? AVVISO_AGI : null });
  ultimaColonnaStampa = costruisciStampa($("stampa"), d);
  $("stampa-messaggio").hidden = !d.bloccata; $("stampa-messaggio").textContent = d.bloccata ?? "";
  return d.bloccata;
}
$("stampa-avvia").addEventListener("click", () => { if (!preparaStampa()) window.print(); });
window.addEventListener("beforeprint", preparaStampa); // anche con Ctrl+P

// B03 – bozza locale e avviso all'uscita (specifica del 08/12/2026). La bozza si aggiorna a ogni controllo,
// anche con dati incompleti; il riferimento «salvato» è l'ultimo file salvato o aperto. Se il browser non
// consente la memoria locale la bozza è disattivata senza errori; l'avviso all'uscita resta.
let ultimoFile = serializza(p); // prova nuova: nulla da salvare
const segnaSalvata = () => { ultimoFile = serializza(p); };
const modificheNonSalvate = () => serializza(p) !== ultimoFile;
function scriviBozzaLocale() { try { localStorage.setItem(CHIAVE_BOZZA, scriviBozza(p, !modificheNonSalvate())); } catch { /* memoria locale non disponibile */ } }
window.addEventListener("beforeunload", (ev) => { if (modificheNonSalvate()) { ev.preventDefault(); ev.returnValue = ""; } });
function nascondiBozza() { $("bozza").hidden = true; delete $("bozza-scarta").dataset.conferma; $("bozza-scarta").textContent = "Scarta e inizia una nuova prova"; }
function ripristinaBozza() {
  let b = null;
  try { b = leggiBozza(localStorage.getItem(CHIAVE_BOZZA)); } catch { /* memoria locale non disponibile */ }
  if (!b || eVuota(b.prova)) return;
  p = b.prova;
  ultimoFile = b.salvata ? serializza(p) : null;
  const ora = b.ora ? new Date(b.ora).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" }) : "";
  $("bozza-testo").textContent = `Ripristinato il lavoro in corso conservato in questo browser${ora ? " (" + ora + ")" : ""}` +
    (b.salvata ? "; coincide con l'ultimo file salvato." : "; non ancora salvato su file.") +
    " Il file JSON resta il documento della prova.";
  $("bozza").hidden = false;
}
$("bozza-scarta").addEventListener("click", () => {
  const b = $("bozza-scarta");
  if (b.dataset.conferma !== "1") { b.dataset.conferma = "1"; b.textContent = "Premi di nuovo per confermare: il lavoro in corso andrà perso"; return; }
  delete b.dataset.conferma;
  p = nuovaProva(); notifiche = []; segnaSalvata(); nascondiBozza(); disegnaTutto();
});
ripristinaBozza();

window.__soilsite = { get prova() { return p; }, get grafico() { return grafico; }, imposta(x) { p = x; disegnaTutto(); }, preparaStampa, get ultimaColonnaStampa() { return ultimaColonnaStampa; } };
disegnaTutto();

// C_N per la tensione verticale efficace (bozza, specifica approvata il 09/12/2026): tre decimali; avviso oltre 200 kPa;
// nessun valore oltre 300 kPa; applicato solo a N60,E per (N1)60,E; mai salvato né stampato.
function aggiornaColonnaCn(cn) {
  document.querySelectorAll("#letture tbody tr").forEach((tr, i) => {
    const td = tr.querySelector("td.cn"); if (!td) return;
    const x = cn?.righe[i], v = x?.valore ?? null;
    td.textContent = v === null ? "—" : virgola(v, 3);
    td.title = !x ? "dati con errori" : v === null ? x.motivo : (x.avviso ?? "");
    td.classList.toggle("non-calcolata", v === null);
    td.classList.toggle("cn-avviso", v !== null && x.avviso !== null);
  });
  const vis = colonneVisibili(p).some((c) => c.id === "C_N");
  $("cn-dichiarazione").hidden = !vis;
  $("cn-dichiarazione").textContent = vis ? DICHIARAZIONE_CN : "";
}

// N60,E (bozza, specifica approvata il 09/12/2026): un decimale, calcolo su N_SPT,eq non arrotondato; «—» con motivo;
// sola correzione energetica; mai salvato né stampato.
function aggiornaColonnaN60e(r) {
  document.querySelectorAll("#letture tbody tr").forEach((tr, i) => {
    const td = tr.querySelector("td.n60e"); if (!td) return;
    const x = r?.righe[i], v = x?.valore ?? null;
    td.textContent = v === null ? "—" : virgola(v, 1);
    td.title = !x ? "dati con errori" : v === null ? x.motivo : "";
    td.classList.toggle("non-calcolata", v === null);
  });
  const vis = colonneVisibili(p).some((c) => c.id === "N60_E");
  $("n60e-dichiarazione").hidden = !vis;
  $("n60e-dichiarazione").textContent = vis ? DICHIARAZIONE_N60E : "";
}

// (N1)60,E = C_N · N60,E (bozza, specifica approvata il 09/12/2026): un decimale, calcolo su valori non arrotondati;
// avviso di C_N nella cella; «—» con motivo; non è (N1)60; mai salvato né stampato.
function aggiornaColonnaN160e(r) {
  document.querySelectorAll("#letture tbody tr").forEach((tr, i) => {
    const td = tr.querySelector("td.n160e"); if (!td) return;
    const x = r?.righe[i], v = x?.valore ?? null;
    td.textContent = v === null ? "—" : virgola(v, 1);
    td.title = !x ? "dati con errori" : v === null ? x.motivo : (x.avviso ?? "");
    td.classList.toggle("non-calcolata", v === null);
    td.classList.toggle("cn-avviso", v !== null && x.avviso !== null);
  });
  const vis = colonneVisibili(p).some((c) => c.id === "N1_60_E");
  $("n160e-dichiarazione").hidden = !vis;
  $("n160e-dichiarazione").textContent = vis ? DICHIARAZIONE_N160E : "";
}
