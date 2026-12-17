import { nuovaProva, valida, serializza, deserializza, STATI_LETTURA, SOGLIE_PREDEFINITE } from "../modello/prova.js";
import { statisticheStrati } from "../modello/statistiche.js";
import { csvLetture, csvStrati, nomeCsv, BOM } from "../modello/csv.js";
import { colonneVisibili, colonnePrincipali } from "../modello/colonne.js";
import { leggiLetture } from "../importa/incolla.js";
import { assegnaLetture, eliminaStrato, nuovoIdStrato, fmt } from "../modello/strati.js";
import { datiProfilo } from "../modello/profilo.js";
import { creaGrafico, aggiornaGrafico, disegnaLegenda, disegnaLegendaRetini } from "./grafico.js";
import { datiColonna, DICHIARAZIONE_RETINI } from "../modello/colonna.js";
import { RETINI, RETINO_NESSUNO, riconosciNatura } from "../modello/retini.js";
import { COMPORTAMENTI, comportamentoAutomatico } from "../modello/comportamento.js";
import { CLASSI_DP, valoriNominali, avvisiClasse, avvisiCampoNormale, strumentoDiCalcolo, passoDiCalcolo, RIF_CLASSI } from "../modello/classi.js";
import { rpdLetture, AVVERTENZA, DICHIARAZIONI } from "../moduli/rpd.js";
import { tensioniLetture } from "../moduli/tensioni.js";
import { calcolaBeta, DICITURA_BETA, RIFERIMENTI_BETA } from "../moduli/beta.js";
import { ORIGINI_ER } from "../moduli/n60e.js";
import { vistaN160e, TITOLO_BOZZE, DICHIARAZIONE_BOZZE } from "../moduli/bozze.js";
import { CASI_E, ETICHETTE_CASO_E, fDaPI } from "../moduli/km1990.js";
import { GENESI, ETICHETTE_GENESI, COLORI_GENESI } from "../modello/genesi.js";
import { COMPRESSIBILITA, ETICHETTE_COMPRESSIBILITA, ORIGINI_ALFA, ETICHETTE_ORIGINE_ALFA, copiaNelSuccessivo } from "../moduli/cptm-sabbie.js";
import { avvisiRiga } from "./avvisi.js";
import { avvisoData } from "../modello/data.js";
import { statisticheRpdStrati } from "../modello/statistiche.js";
import { datiStampa } from "../modello/stampa.js";
import { costruisciStampa } from "./stampa.js";
import { impostaRivestimento, impostaStato, nuovaLettura } from "../modello/letture.js";
import { nuovaProvaCptm, ORIGINI_NK } from "../modello/cptm.js";
import { ETICHETTE_ORIGINE_NK, copiaNk } from "../moduli/cu-cptm.js";
import { retinoStrato } from "../modello/retini.js";
import { disegnaStrumentoCptm, disegnaLettureCptm, aggiornaCptm } from "./cptm.js";
import { aggiornaRisultati } from "./risultati.js";
import { leggiLettureCptm } from "../importa/incolla-cptm.js";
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

const isCptm = () => p.tipo_prova === "CPTM";
// Cambio del tipo di prova (v0.5.0): nuova prova del tipo scelto; identificazione, strati e falda si conservano (campi comuni),
// strumento e letture ripartono da zero perché i due modelli non sono compatibili. Il file salvato non cambia.
function cambiaTipo(tipo) {
  if ((tipo === "CPTM") === isCptm()) return;
  const n = tipo === "CPTM" ? nuovaProvaCptm() : nuovaProva();
  Object.assign(n, { cantiere: p.cantiere, id: p.id, data_prova: p.data_prova, note: p.note, strati: p.strati.map((x) => ({ id: x.id, z_da_m: x.z_da_m, z_a_m: x.z_a_m, natura: x.natura, ...(x.retino_carg ? { retino_carg: x.retino_carg } : {}), ...(x.genesi ? { genesi: x.genesi } : {}), gamma_kN_m3: x.gamma_kN_m3, gamma_sat_kN_m3: x.gamma_sat_kN_m3, note: x.note, ...(tipo === "CPTM" ? {} : { caso_E: null }) })), falda: p.falda });
  const aveva = p.letture.length;
  p = n; chiudiImport();
  notifiche = aveva ? [`Tipo di prova cambiato: ${aveva === 1 ? "la lettura e lo strumento sono stati azzerati" : `le ${aveva} letture e lo strumento sono stati azzerati`}; identificazione, strati e falda conservati.`] : [];
  disegnaTutto();
}
function disegnaProva() {
  const tipo = el("select", { id: "tipo-prova" }, el("option", { value: "DP" }, "Prova penetrometrica dinamica (DP)"), el("option", { value: "CPTM" }, "CPT a punta meccanica (CPTM)"));
  tipo.value = isCptm() ? "CPTM" : "DP"; tipo.addEventListener("change", () => cambiaTipo(tipo.value));
  const c = $("prova"); c.replaceChildren(
    campo("Cantiere", p.cantiere, (v) => (p.cantiere = v), { testo: true }),
    campo("Identificativo prova", p.id, (v) => (p.id = v), { testo: true }),
    campoData(),
    el("label", {}, "Tipo di prova", tipo));
}
// v1.0.3 (M5): il campo resta testo libero; un avviso non bloccante segnala il formato non riconosciuto (modello/data.js).
function campoData() {
  const nota = el("span", { class: "avviso-data", id: "avviso-data", role: "status", "aria-live": "polite" });
  const agg = () => { nota.textContent = avvisoData(p.data_prova) ?? ""; };
  const l = campo("Data della prova", p.data_prova, (v) => { p.data_prova = v; agg(); }, { testo: true });
  l.append(nota); agg();
  return l;
}

function disegnaStrumento() {
  const s = p.strumento, c = $("strumento");
  const sel = el("select", {}, ...CLASSI.map((k) => el("option", { value: k }, k || "— non indicata —")));
  sel.value = s.classe ?? ""; sel.addEventListener("change", () => { s.classe = sel.value || null; disegnaStrumento(); controlla(); });
  // Valori nominali di classe (specifica approvata il 13/12/2026): solo con il pulsante, solo maglio, caduta e area.
  const k = s.classe && Object.hasOwn(CLASSI_DP, s.classe) ? CLASSI_DP[s.classe] : null;
  const nom = el("button", { type: "button", id: "applica-classe", title: `Massa del maglio, altezza di caduta e area della punta (${RIF_CLASSI})` }, "Applica valori nominali della classe");
  nom.disabled = !k;
  nom.addEventListener("click", () => { const v = valoriNominali(s.classe); if (v) { Object.assign(s, v); disegnaTutto(); } });
  const conMax = (lab, max, u) => { if (k) lab.append(el("span", { class: "max-classe" }, `max classe ${s.classe}: ${String(max).replace(".", ",")} ${u}`)); return lab; };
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
    conMax(numCampo("Massa aste per metro", s, "m_aste_per_m_kg_m", "kg/m"), k?.max_aste_kg_m, "kg/m"),
    numCampo("Lunghezza di un'asta", s, "lunghezza_aste_m", "m"), // nome interno invariato (decisione del 02/12/2026)
    conMax(numCampo("Massa incudine e guida", s, "m_incudine_guida_kg", "kg"), k?.max_incudine_kg, "kg"),
    ...campiER(s),
    el("label", { class: "chk" }, chk, "Prova eseguita con rivestimento"),
    ...(s.rivestimento_usato ? [numCampo("Caduta sul rivestimento H′", s, "H_rivestimento_m", "m")] : []),
    el("div", {}, nom, " ", pre));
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
  if (isCptm()) return; // la CPTM aggiorna lo strato a ogni controllo
  const righe = assegnaLetture(p).righe;
  document.querySelectorAll("#letture tbody tr").forEach((tr, i) => tr.querySelector("td.strato").replaceWith(cellaStrato(p.letture[i], righe[i])));
}

function disegnaLetture() {
  const cols = colonneVisibili(p).filter((c) => ["z", "N", "Nr"].includes(c.id));
  const intest = { z: "Profondità z (m)", N: p.strumento.rivestimento_usato ? "Np (colpi punta)" : "N (colpi)", Nr: "Nr (colpi rivestimento)" };
  const conRpd = colonneVisibili(p).some((c) => c.id === "R_pd");
  const colTens = colonneVisibili(p).filter((c) => COLONNE_TENSIONI.includes(c.id));
  // vista principale (v0.4, specifica approvata il 10/12/2026): C_N, N_SPT,eq e N60,E solo nel dettaglio di (N1)60,E
  const conN160e = colonnePrincipali(p).some((c) => c.id === "N1_60_E");
  const conDr = conN160e && colonnePrincipali(p).some((c) => c.id === "I_D"); // Dr in bozza (v0.4, 10/12/2026)
  // φ′, c_u ed E′ in bozza (v0.4.2, claude/soilsite-v042-km1990-specifica.md): dopo Dr, prima di Avviso
  const KM = [["phi", "phi", "φ′ = tan⁻¹[N60,E / (12,2 + 20,3·σ′v0/pa)]^0,34 (Kulhawy & Mayne 1990, eq. 4-11, p. 4-14)"],
    ["S_u", "cu", "c_u = 0,06·pa·N60,E (Kulhawy & Mayne 1990, eq. 4-59, p. 4-53)"], ["E_ds", "e", ""], ["moduli", "m", ""]]
    .filter(([id]) => conN160e && colonnePrincipali(p).some((c) => c.id === id));
  const etKM = Object.fromEntries(colonneVisibili(p).map((c) => [c.id, c.etichetta]));
  // intestazioni numeriche su due righe: nome sopra, unità e «bozza» sotto (il testo della cella non cambia)
  const thNum = (t) => { const k = t.indexOf(" ("); return el("th", { class: "num" }, ...(k > 0 ? [t.slice(0, k), el("span", { class: "u" }, t.slice(k))] : [t])); };
  // intestazioni di gruppo per categoria (v1.0): Dati · Tensioni · Resistenza · Deformabilità · Avvisi
  const nRes = conN160e ? 1 + (conDr ? 1 : 0) + KM.filter(([id]) => ["phi", "S_u"].includes(id)).length : 0, nDef = KM.filter(([id]) => ["E_ds", "moduli"].includes(id)).length;
  const gr = (t, n) => (n ? [el("th", { colspan: String(n) }, t)] : []);
  const gruppi = el("tr", { class: "gruppi" }, ...gr("Dati", cols.length + 2), ...gr("Tensioni", colTens.length), ...gr("R_pd", conRpd ? 1 : 0),
    ...gr("Resistenza", nRes), ...gr("Deformabilità", nDef), ...gr("Avvisi", conN160e ? 1 : 0), el("th", {}, ""));
  const t = el("table", {}, el("thead", {}, gruppi, el("tr", {}, ...cols.map((c) => el("th", {}, intest[c.id])), el("th", {}, "Stato"), el("th", {}, "Strato"),
    ...colTens.map((c) => thNum(c.etichetta)),
    ...(conRpd ? [thNum("R_pd (MPa)")] : []),
    ...(conN160e ? [thNum("(N1)60,E"), ...(conDr ? [thNum("Dr (%)")] : []),
      ...KM.map(([id]) => thNum(etKM[id])), el("th", {}, "Avviso")] : []), el("th", {}, ""))));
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
      ...(conRpd ? [el("td", { class: "rpd" })] : []), // R_pd riempita da controlla()
      ...(conN160e ? [el("td", { class: "n160e num" }), ...(conDr ? [el("td", { class: "dr num", title: "Dr = √[(N1)60,E / 60] (Skempton 1986, p. 446)" })] : []),
        ...KM.map(([, cls, tit]) => el("td", { class: `${cls} km num`, title: tit })),
        el("td", { class: "avviso-n160e" })] : []), el("td", {}, del))); // (N1)60,E, Dr, φ′, c_u, E′ e Avviso riempiti da controlla()
  });
  t.append(tb); $("letture").replaceChildren(t);
}

function disegnaStrati() {
  const conE = !isCptm() && colonneVisibili(p).some((c) => c.id === "E_ds"); // caso di E′ per strato (v0.4.2), dato salvato nel file
  const conPI = !isCptm() && colonneVisibili(p).some((c) => c.id === "moduli"); // PI per M della DP (v1.0, B2)
  const t = el("table", {}, el("thead", {}, el("tr", {}, ...["Strato", "Da (m)", "A (m)", "Natura del terreno", "Retino CARG (colonna)", "γ (kN/m³)", "γsat (kN/m³)",
    "Genesi (colore CARG)",
    ...(conE ? ["Caso di E′ (Kulhawy & Mayne 1990, eq. 5-26)"] : []), ...(conPI ? ["PI (%) per M (f usato)"] : []),
    ...(isCptm() ? ["N_k (c_u)", "N_k,max (facoltativo)", "Origine di N_k", "Motivazione di N_k", "",
      "Compressibilità (Q_C)", "OCR", "α di M (coesivi)", "Origine di α", "Motivazione di α", ""] : []), ""].map((h) => el("th", {}, h)))));
  const tb = el("tbody");
  p.strati.forEach((s, i) => {
    const n = (k) => { const inp = el("input", { type: "text", inputmode: "decimal", class: "num", value: mostra(s[k]) }); inp.addEventListener("input", () => { s[k] = leggiNum(inp.value); aggiornaColonnaStrato(); controlla(); }); return el("td", {}, inp); };
    // Retino CARG (v0.5.1): «Automatico» lascia il campo assente nel file (riconoscimento dalla natura); la scelta prevale sulla natura.
    const ret = el("select", { class: "retino-carg", title: "Retino della colonna stratigrafica (Libreria dei simboli CARG, Strato 18)" },
      el("option", { value: "" }, "Automatico (dalla natura)"),
      ...Object.entries(RETINI).map(([k, x]) => el("option", { value: k }, `${k} – ${x.nome}`)),
      el("option", { value: RETINO_NESSUNO }, "Nessuno (fascia bianca)"));
    ret.value = s.retino_carg && (Object.hasOwn(RETINI, s.retino_carg) || s.retino_carg === RETINO_NESSUNO) ? s.retino_carg : "";
    const esito = el("span", { class: "retino-esito" });
    const aggiornaEsito = () => {
      if (ret.value) { esito.textContent = ""; return; }
      const r = riconosciNatura(s.natura);
      esito.textContent = r.retino ? `→ ${r.retino.id}` : "→ non riconosciuto";
      esito.title = r.retino ? `${r.retino.id} – ${r.retino.nome}, riconosciuto dalla natura` : `Natura non associata a un retino: ${r.motivo}`;
    };
    ret.addEventListener("change", () => { if (ret.value) s.retino_carg = ret.value; else delete s.retino_carg; aggiornaEsito(); controlla(); });
    aggiornaEsito();
    const nat = el("input", { type: "text", value: s.natura }); const comp = sceltaComportamento(s);
    nat.addEventListener("input", () => { s.natura = nat.value; aggiornaEsito(); comp.aggiorna(); aggiornaColonnaStrato(); controlla(); });
    const del = el("button", { type: "button", class: "x", title: "Elimina strato" }, "×");
    del.addEventListener("click", () => {
      const k = eliminaStrato(p, s.id);
      notifiche = k ? [`Strato ${s.id} eliminato: ${k === 1 ? "1 lettura che lo indicava è tornata" : k + " letture che lo indicavano sono tornate"} senza scelta.`] : [];
      disegnaStrati(); disegnaLetture(); controlla();
    });
    const caso = el("select", { class: "caso-e" }, el("option", { value: "" }, "— da scegliere"),
      ...CASI_E.map((k) => el("option", { value: k }, ETICHETTE_CASO_E[k])));
    caso.value = CASI_E.includes(s.caso_E) ? s.caso_E : "";
    caso.addEventListener("change", () => { s.caso_E = caso.value || null; controlla(); });
    tb.append(el("tr", {}, el("td", { class: "id" }, s.id), n("z_da_m"), n("z_a_m"), el("td", {}, nat, ...comp), el("td", { class: "retino" }, ret, esito), n("gamma_kN_m3"), n("gamma_sat_kN_m3"),
      cellaGenesi(s), ...(conE ? [el("td", {}, caso)] : []), ...(conPI ? [cellaPI(s)] : []), ...(isCptm() ? [...celleNk(s), ...celleSabbie(s)] : []), el("td", {}, del)));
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

// Comportamento per la via di M (v1.1, A5): «Automatico» lascia i campi assenti nel file; la motivazione compare solo con la scelta.
function sceltaComportamento(s) {
  const auto = el("option", { value: "" });
  const sel = el("select", { class: "comportamento", "data-strato": s.id, title: "Comportamento dello strato: decide la via di calcolo di M" },
    auto, ...COMPORTAMENTI.map((k) => el("option", { value: k }, k === "sabbioso" ? "Sabbioso" : "Coesivo")));
  sel.value = COMPORTAMENTI.includes(s.comportamento) ? s.comportamento : "";
  const mot = el("input", { type: "text", class: "comportamento-motivazione", "data-strato": s.id, value: s.comportamento_motivazione ?? "",
    placeholder: "motivazione (obbligatoria)", "aria-label": `Motivazione del comportamento, strato ${s.id}` });
  const aggiorna = () => { auto.textContent = `Automatico (${comportamentoAutomatico(s) ?? "non determinato"})`; mot.hidden = !sel.value; };
  sel.addEventListener("change", () => { if (sel.value) s.comportamento = sel.value; else { delete s.comportamento; delete s.comportamento_motivazione; mot.value = ""; } aggiorna(); controlla(); });
  mot.addEventListener("input", () => { if (mot.value) s.comportamento_motivazione = mot.value; else delete s.comportamento_motivazione; controlla(); });
  aggiorna();
  return Object.assign([el("div", {}, sel), mot], { aggiorna });
}

// Genesi (v1.0, C1): menu con campione del colore CARG; «non indicata» toglie il campo dal file (retino in nero).
function cellaGenesi(s) {
  const g = el("select", { class: "genesi", "data-strato": s.id, title: "Genesi del deposito: colore del retino secondo la Libreria dei simboli CARG" },
    el("option", { value: "" }, "non indicata (nero)"), ...GENESI.map((k) => el("option", { value: k }, ETICHETTE_GENESI[k])));
  g.value = GENESI.includes(s.genesi) ? s.genesi : "";
  const campione = el("span", { class: "genesi-campione", "aria-hidden": "true" });
  const tinta = () => { campione.style.background = GENESI.includes(s.genesi) ? COLORI_GENESI[s.genesi] : "#000"; }; // CSSOM: ammesso dalla CSP
  g.addEventListener("change", () => { if (g.value) s.genesi = g.value; else delete s.genesi; tinta(); controlla(); });
  tinta();
  return el("td", { class: "genesi" }, campione, g);
}
// PI per M della DP (v1.0, B2): accanto al campo il valore di f effettivamente usato nel calcolo (fDaPI), oppure il motivo.
function cellaPI(s) {
  const inp = el("input", { type: "text", inputmode: "decimal", class: "num pi", "data-strato": s.id, value: mostra(s.PI) });
  const esito = el("span", { class: "pi-f" });
  const agg = () => { const f = fDaPI(s.PI);
    esito.textContent = s.PI == null || Number.isNaN(s.PI) ? "" : f === null ? "fuori da 15–65" : `f = ${virgola(f, 2)}`;
    esito.title = f === null ? "M non calcolato: f è definito dalla Fig. 6-9 solo tra PI 15 e 65 (nessuna estrapolazione)" : "f dalla Fig. 6-9 (Kulhawy & Mayne 1990, p. 6-9): valore usato nel calcolo di M"; };
  inp.addEventListener("input", () => { const v = leggiNum(inp.value); if (v === null) delete s.PI; else s.PI = v; agg(); controlla(); });
  agg();
  return el("td", {}, inp, " ", esito);
}
// Compressibilità, OCR e α di M per la CPTM (v1.0, A2, A4, A5): facoltativi, senza default; pulsante «NC (OCR = 1)»;
// «Copia nel successivo» copia compressibilità, OCR e genesi nello strato seguente per profondità.
function celleSabbie(s) {
  const comp = el("select", { class: "compressibilita", "data-strato": s.id, title: Object.values(ETICHETTE_COMPRESSIBILITA).join("\n") },
    el("option", { value: "" }, "— scegliere"), ...COMPRESSIBILITA.map((k) => el("option", { value: k, title: ETICHETTE_COMPRESSIBILITA[k] }, ETICHETTE_COMPRESSIBILITA[k].split(" – ")[0])));
  comp.value = COMPRESSIBILITA.includes(s.compressibilita) ? s.compressibilita : "";
  comp.addEventListener("change", () => { if (comp.value) s.compressibilita = comp.value; else delete s.compressibilita; controlla(); });
  const ocr = el("input", { type: "text", inputmode: "decimal", class: "num ocr", "data-strato": s.id, value: mostra(s.OCR) });
  ocr.addEventListener("input", () => { const v = leggiNum(ocr.value); if (v === null) delete s.OCR; else s.OCR = v; controlla(); });
  const nc = el("button", { type: "button", class: "ocr-nc", title: "Sabbia normalmente consolidata: OCR = 1" }, "NC (OCR = 1)");
  nc.addEventListener("click", () => { s.OCR = 1; ocr.value = "1"; controlla(); });
  const a = el("input", { type: "text", inputmode: "decimal", class: "num alfa", "data-strato": s.id, value: mostra(s.alfa_M), title: "M = α·q_c per terreni coesivi (Kulhawy & Mayne 1990, eq. 6-14): valori 0,4–8, la maggior parte 1–3" });
  a.addEventListener("input", () => { const v = leggiNum(a.value); if (v === null) delete s.alfa_M; else s.alfa_M = v; controlla(); });
  const ori = el("select", { class: "alfa-origine", "data-strato": s.id }, el("option", { value: "" }, "— scegliere"), ...ORIGINI_ALFA.map((k) => el("option", { value: k }, ETICHETTE_ORIGINE_ALFA[k])));
  ori.value = ORIGINI_ALFA.includes(s.alfa_M_origine) ? s.alfa_M_origine : "";
  ori.addEventListener("change", () => { if (ori.value) s.alfa_M_origine = ori.value; else delete s.alfa_M_origine; controlla(); });
  const mot = el("input", { type: "text", class: "alfa-motivazione", "data-strato": s.id, value: s.alfa_M_motivazione ?? "", placeholder: "testo libero" });
  mot.addEventListener("input", () => { if (mot.value) s.alfa_M_motivazione = mot.value; else delete s.alfa_M_motivazione; controlla(); });
  const cp = el("button", { type: "button", class: "copia-successivo", title: "Copia compressibilità, OCR e genesi nello strato successivo (i campi vuoti qui si svuotano anche là)" }, "Copia nel successivo");
  const ultimo = [...p.strati].sort((a, b) => a.z_da_m - b.z_da_m).at(-1); cp.disabled = ultimo === s; // ultimo strato: nessun successivo
  cp.addEventListener("click", () => { const d = copiaNelSuccessivo(p, s.id);
    notifiche = [d ? `Compressibilità, OCR e genesi dello strato ${s.id} copiati nello strato ${d}.` : `Strato ${s.id}: nessuno strato successivo.`]; disegnaStrati(); controlla(); });
  return [el("td", {}, comp), el("td", {}, ocr, " ", nc), el("td", {}, a), el("td", {}, ori), el("td", {}, mot), el("td", {}, cp)];
}

// N_k per strato della CPTM (v0.5.2, specifica approvata il 14/12/2026): facoltativo, senza default; origine e motivazione
// obbligatorie perché c_u sia calcolata. Il pulsante copia i quattro campi sugli strati con lo stesso retino CARG.
function celleNk(s) {
  const n = (k, cls) => { const inp = el("input", { type: "text", inputmode: "decimal", class: `num ${cls}`, "data-strato": s.id, value: mostra(s[k]) });
    inp.addEventListener("input", () => { const v = leggiNum(inp.value); if (v === null) delete s[k]; else s[k] = v; controlla(); }); return el("td", {}, inp); };
  const ori = el("select", { class: "nk-origine", "data-strato": s.id }, el("option", { value: "" }, "— scegliere"), ...ORIGINI_NK.map((k) => el("option", { value: k }, ETICHETTE_ORIGINE_NK[k])));
  ori.value = ORIGINI_NK.includes(s.N_k_origine) ? s.N_k_origine : "";
  ori.addEventListener("change", () => { if (ori.value) s.N_k_origine = ori.value; else delete s.N_k_origine; controlla(); });
  const mot = el("input", { type: "text", class: "nk-motivazione", "data-strato": s.id, value: s.N_k_motivazione ?? "", placeholder: "testo libero" });
  mot.addEventListener("input", () => { if (mot.value) s.N_k_motivazione = mot.value; else delete s.N_k_motivazione; controlla(); });
  const r = retinoStrato(s).retino;
  const cp = el("button", { type: "button", class: "copia-nk", title: r ? `Copia N_k, N_k,max, origine e motivazione sugli strati con retino ${r.id}` : "Retino dello strato non riconosciuto: copia non disponibile" }, "Copia N_k");
  cp.disabled = !r;
  cp.addEventListener("click", () => { if (s.N_k == null) { notifiche = [`Strato ${s.id}: inserire prima N_k.`]; controlla(); return; }
    const f = copiaNk(p, s.id, retinoStrato);
    notifiche = [f.length ? `N_k dello strato ${s.id} copiato sugli strati ${f.join(", ")} (stesso retino ${r.id}).` : `Nessun altro strato con retino ${r.id}.`]; disegnaStrati(); controlla(); });
  return [n("N_k", "nk"), n("N_k_max", "nk-max"), el("td", {}, ori), el("td", {}, mot), el("td", {}, cp)];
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
function controllaCptm() {
  scriviBozzaLocale();
  const e = valida(p).concat(p.letture.some((r) => Number.isNaN(r.z_m) || Number.isNaN(r.qc) || Number.isNaN(r.fs)) ? ["valore numerico non leggibile in una lettura"] : []);
  $("errori").replaceChildren(...(e.length ? e.map((m) => el("li", {}, m)) : [el("li", { class: "ok" }, "Nessun errore nei dati inseriti.")]));
  $("avvisi").replaceChildren(...notifiche.map((m) => el("li", {}, m))); notifiche = [];
  $("titolo-avvisi").hidden = !$("avvisi").children.length;
  if (!e.length && p.letture.length) $("stampa-messaggio").hidden = true;
  aggiornaCptm(p, e, { controlla, ridisegnaLetture: () => { disegnaLettureCptm(p, cbCptm); } });
  aggiornaRisultati(p, e);
}
const cbCptm = { controlla: () => controlla(), ridisegnaLetture: () => { disegnaLettureCptm(p, cbCptm); controlla(); } };
function controlla() {
  if (isCptm()) return controllaCptm();
  scriviBozzaLocale();
  const e = valida(p).concat(p.letture.some((r) => Number.isNaN(r.z_m) || Number.isNaN(r.N) || Number.isNaN(r.Nr)) ? ["valore numerico non leggibile in una lettura"] : []);
  const ul = $("errori");
  ul.replaceChildren(...(e.length ? e.map((m) => el("li", {}, m)) : [el("li", { class: "ok" }, "Nessun errore nei dati inseriti.")]));
  // avvisi su strati e assegnazione: non bloccanti, mostrati quando i dati sono senza errori
  const rpd = e.length ? null : rpdLetture(p);
  const ten = e.length ? null : tensioniLetture(p);
  const a = notifiche.concat(avvisiClasse(p.strumento), e.length ? [] : avvisiCampoNormale(p), e.length ? [] : assegnaLetture(p).avvisi, e.length ? [] : datiColonna(p).avvisi, ten ? ten.avvisi : [], rpd && colonneVisibili(p).some((c) => c.id === "R_pd") ? rpd.avvisi : []);
  $("avvisi").replaceChildren(...a.map((m) => el("li", {}, m)));
  notifiche = []; // mostrate una volta: la modifica, l'aggiunta o il caricamento successivi le azzerano
  $("titolo-avvisi").hidden = !a.length;
  if (!e.length && p.letture.length) $("stampa-messaggio").hidden = true;
  disegnaStatistiche(e);
  disegnaProfilo(e);
  aggiornaColonnaRpd(rpd);
  aggiornaColonneTensioni(ten);
  aggiornaColonnaN160e(e.length ? null : vistaN160e(p));
  disegnaRpd(e);
  disegnaBeta();
  aggiornaRisultati(p, e);
}

// β di normalizzazione energetica DP/SPT (Pasqualini 1983, Tav. 11.2; SPT di riferimento AGI 1977; calcolabile con avvertenza dalla v1.0.4): un valore per prova,
// dai soli dati dello strumento; mai salvato, nello Strumento del rapporto dalla v1.0.4.
const virgola = (x, c) => x.toFixed(c).replace(".", ",");
function disegnaBeta() {
  const b = calcolaBeta(strumentoDiCalcolo(p.strumento));
  const esito = b.ok
    ? el("p", {}, `β = ${virgola(b.beta, 3)} (Pasqualini 1983; SPT di riferimento AGI 1977) · lavoro specifico nominale per colpo: DP ${virgola(b.lavoro_DP_kJ_m2, 1)} kJ/m² ` +
        `su passo ${virgola(passoDiCalcolo(p.strumento), 2)} m; SPT di riferimento ${virgola(b.lavoro_SPT_kJ_m2, 1)} kJ/m² su 0,30 m`)
    : el("p", {}, `β non calcolata (${b.motivo})`);
  $("beta").replaceChildren(esito, el("ul", {}, el("li", {}, DICITURA_BETA), ...RIFERIMENTI_BETA.map((r) => el("li", {}, r))));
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

// R_pd per lettura e per strato (specifica approvata il 02/12/2026; calcolabile con avvertenza e nel rapporto dalla v1.0.4); nulla si salva.
const f2 = (x) => (x === null ? "—" : x.toFixed(2).replace(".", ","));
function cellaRpd(x) {
  const td = el("td", { class: "rpd" });
  if (!x) { td.classList.add("non-calcolata"); td.append(el("span", { class: "valore" }, "—"), el("span", { class: "tratto" }, "dati con errori")); return td; }
  if (x.codice !== "calcolata") { td.classList.add("non-calcolata"); td.title = x.motivo; td.append(el("span", { class: "valore" }, "—"), el("span", { class: "tratto" }, x.motivo)); return td; }
  td.title = `Δ ${fmt(x.Delta)} m · m′ ${x.mPrime.toFixed(1).replace(".", ",")} kg · r_d ${f2(x.rd / 1e6)} MPa · e ${String(Math.round(x.e * 1e5) / 1e5).replace(".", ",")} m/colpo · ${x.n_aste} ${x.n_aste === 1 ? "asta" : "aste"}`; // v1.0.1: dettagli nel suggerimento, riga su una linea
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

function aggiungiLetturaCptm() {
  p.letture.push({ z_m: p.letture.length ? null : 0, qc: null, fs: null, stato: "valida", assegnazione: null }); // dato da inserire, mai 0 inventato
  disegnaLettureCptm(p, cbCptm); controlla();
  document.querySelector("#cptm-letture tbody tr:last-child td:nth-child(1) input")?.focus();
}
function aggiungiLettura() {
  p.letture.push(nuovaLettura(p)); // B09: N vuoto da inserire, mai 0 inventato
  disegnaLetture(); controlla();
  document.querySelector("#letture tbody tr:last-child td:nth-child(2) input")?.focus();
}
function aggiungiStrato() {
  const ult = p.strati.at(-1);
  p.strati.push({ id: nuovoIdStrato(p.strati), z_da_m: ult ? ult.z_a_m : 0, z_a_m: null, natura: "", gamma_kN_m3: null, gamma_sat_kN_m3: null, note: "", caso_E: null });
  disegnaStrati(); controlla();
}

const SEZ_DP = ["s-strumento", "s-letture", "s-statistiche", "s-profilo", "s-rpd"], SEZ_CPTM = ["s-cptm-strumento", "s-cptm-letture", "s-cptm-statistiche", "s-cptm-profilo"];
function mostraSezioni() {
  for (const id of SEZ_DP) $(id).hidden = isCptm();
  for (const id of SEZ_CPTM) $(id).hidden = !isCptm();
  $("controlli-guida-dp").hidden = isCptm();
}
function disegnaTutto() {
  mostraSezioni();
  if (isCptm()) { disegnaProva(); disegnaStrumentoCptm(p, cbCptm); disegnaLettureCptm(p, cbCptm); disegnaStrati(); controlla(); if (!$("import").hidden) anteprima(); return; }
  disegnaProva(); disegnaStrumento(); disegnaLetture(); disegnaStrati(); disegnaSoglie(); controlla(); if (!$("import").hidden) anteprima(); }

// Importazione da Excel/CSV (specifica approvata il 02/12/2026): anteprima, poi sostituzione delle letture.
let esitoImport = null;
function anteprimaCptm() {
  $("import-guida").textContent = `Colonne in quest'ordine: profondità z (m), q_c, f_s (nell'unità dichiarata: ${p.strumento.unita ?? "da scegliere nello strumento"}). ` +
    "Separatore tabulatore (incolla da Excel) o «;»; virgola o punto decimale; prima riga di intestazione facoltativa. " +
    "Nella colonna q_c: numero ≥ 0, vuoto = mancante, P = preforo, R = rifiuto; f_s facoltativa.";
  $("import-conferma").hidden = true;
  const testo = $("import-testo").value;
  esitoImport = testo.trim() ? leggiLettureCptm(testo, p) : null;
  const e = esitoImport?.errori ?? [], L = esitoImport?.letture ?? [], w = esitoImport?.avvisi ?? [];
  $("import-errori").replaceChildren(...e.map((x) => el("li", {}, (x.riga ? `Riga ${x.riga}: ` : "") + x.messaggio)),
    ...w.map((x) => el("li", { class: "avviso" }, `Avviso, riga ${x.riga}: ${x.messaggio}`)));
  $("import-anteprima").replaceChildren(...(L.length ? [el("table", {},
    el("thead", {}, el("tr", {}, ...["z (m)", "q_c", "f_s", "Stato"].map((h) => el("th", {}, h)))),
    el("tbody", {}, ...L.map((r) => el("tr", {}, el("td", { class: "num" }, mostra(r.z_m)), el("td", { class: "num" }, mostra(r.qc)), el("td", { class: "num" }, mostra(r.fs)), el("td", {}, r.stato)))))] : []));
  const b = $("import-esegui");
  b.disabled = !L.length || e.length > 0;
  b.textContent = L.length && !e.length ? `Importa ${L.length} letture${esitoImport.intestazione ? " (intestazione saltata)" : ""}` : "Importa";
}
function anteprima() {
  if (isCptm()) return anteprimaCptm();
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
  chiudiImport(); if (isCptm()) disegnaLettureCptm(p, cbCptm); else disegnaLetture(); controlla();
}
const apriImport = () => { $("import").hidden = false; anteprima(); $("import-testo").focus(); };
$("apri-import").addEventListener("click", apriImport);
$("cptm-apri-import").addEventListener("click", apriImport);
$("cptm-agg-lettura").addEventListener("click", aggiungiLetturaCptm);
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
  const d = datiStampa(p, { allegato: $("stampa-allegato").value, avvisoPreset: p.strumento.preset === "AGI 1977" ? AVVISO_AGI : null,
    parametri: $("stampa-parametri").checked });
  ultimaColonnaStampa = costruisciStampa($("stampa"), d);
  $("stampa-messaggio").hidden = !d.bloccata; $("stampa-messaggio").textContent = d.bloccata ?? "";
  return d.bloccata;
}
$("stampa-avvia").addEventListener("click", () => { if (!preparaStampa()) window.print(); });
// v1.0.4: casella dei parametri stimati accesa per impostazione, senza conferma (l'avvertenza è stampata in testa alla sezione)
$("stampa-parametri").addEventListener("change", () => { $("stampa-messaggio").hidden = true; });
window.addEventListener("beforeprint", preparaStampa); // anche con Ctrl+P

// v1.0.4 (voce 4): esportazione CSV per lettura e per strato; con errori nei dati l'esportazione è bloccata con il motivo.
function scaricaCsv(tipo) {
  const errori = valida(p).concat(p.letture.some((r) => Number.isNaN(r.z_m) || Number.isNaN(r.N) || Number.isNaN(r.qc) || Number.isNaN(r.fs)) ? ["valore non leggibile"] : []);
  if (errori.length || !(p.letture ?? []).length) {
    $("stampa-messaggio").textContent = errori.length ? "Esportazione CSV non disponibile: i dati hanno errori (vedi Controlli)." : "Esportazione CSV non disponibile: nessuna lettura inserita.";
    $("stampa-messaggio").hidden = false; return;
  }
  $("stampa-messaggio").hidden = true;
  const testo = BOM + (tipo === "letture" ? csvLetture(p) : csvStrati(p));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([testo], { type: "text/csv;charset=utf-8" }));
  a.download = nomeCsv(p, tipo); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$("csv-letture").addEventListener("click", () => scaricaCsv("letture"));
$("csv-strati").addEventListener("click", () => scaricaCsv("strati"));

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

// (N1)60,E = C_N · N60,E (bozza): un decimale, calcolo su valori non arrotondati; mai salvato né stampato.
// Vista principale (specifica approvata il 10/12/2026): colonna «Avviso» con il motivo del «—» o gli avvisi di C_N e di Dr;
// passaggi N_SPT,eq, N60,E, C_N nel dettaglio (suggerimento della cella); una sola dichiarazione per le tre voci.
// Colonna «Avviso» compatta (v0.4.2): etichette brevi con il numero di avvisi; testo completo nel suggerimento e
// nell'elenco che si apre cliccando o con la tastiera (details/summary). data-completo conserva il testo intero della riga.
function riempiAvviso(td, testo) {
  td.dataset.completo = testo; td.title = "";
  const { completi, brevi } = avvisiRiga(testo);
  if (!completi.length) { td.replaceChildren(); return; }
  td.title = completi.join("\n");
  td.replaceChildren(el("details", { class: "avv-det" },
    el("summary", {}, el("span", { class: "n", "aria-label": `${completi.length} ${completi.length === 1 ? "avviso" : "avvisi"}` }, String(completi.length)), " ", brevi.join(" · ")),
    el("ul", {}, ...completi.map((c) => el("li", {}, c)))));
}
function aggiornaColonnaN160e(r) {
  document.querySelectorAll("#letture tbody tr").forEach((tr, i) => {
    const td = tr.querySelector("td.n160e"); if (!td) return;
    const av = tr.querySelector("td.avviso-n160e");
    const x = r?.righe[i], v = x?.valore ?? null;
    td.textContent = v === null ? "—" : virgola(v, 1);
    td.title = x ? x.dettaglio : "dati con errori";
    riempiAvviso(av, x ? [x.avviso, x.avvisoKM].filter(Boolean).join(" · ") : "dati con errori");
    td.classList.toggle("non-calcolata", v === null);
    td.classList.toggle("cn-avviso", !!x?.avvisoCN);
    const tdr = tr.querySelector("td.dr"); // Dr in %, un decimale, calcolo sul rapporto non arrotondato; avviso non bloccante
    if (tdr) {
      const d = x?.dr ?? null;
      tdr.textContent = d === null ? "—" : virgola(100 * d, 1);
      tdr.classList.toggle("non-calcolata", d === null);
      tdr.classList.toggle("dr-avviso", !!x?.avvisoDr);
    }
    // φ′ (°), c_u (kPa), E′ (MPa): un decimale, calcolo su N60,E non arrotondato; senza valore «—»
    for (const [cls, k] of [["phi", "phi"], ["cu", "cu"], ["e", "e"], ["m", "m"]]) {
      const c = tr.querySelector(`td.${cls}`); if (!c) continue;
      const v = x?.[k] ?? null;
      c.textContent = v === null ? "—" : virgola(v, 1);
      c.classList.toggle("non-calcolata", v === null);
      if (k === "e") c.title = !x ? "dati con errori" : v === null ? (x.eMotivo ?? "") : "E′ = k·pa·N60,E (Kulhawy & Mayne 1990, eq. 5-26a–c, pp. 5-17 e 5-18)";
      if (k === "m") c.title = !x ? "dati con errori" : v === null ? (x.mMotivo ?? "") : `M = f·pa·N60,E con f = ${virgola(x.mF, 2)} dalla Fig. 6-9 (Kulhawy & Mayne 1990, eq. 6-13, p. 6-8)`;
    }
  });
  const vis = colonnePrincipali(p).some((c) => c.id === "N1_60_E");
  $("bozze-dichiarazione").hidden = !vis;
  $("bozze-dichiarazione").replaceChildren(...(vis ? [el("strong", {}, TITOLO_BOZZE), DICHIARAZIONE_BOZZE.slice(TITOLO_BOZZE.length)] : []));
}
