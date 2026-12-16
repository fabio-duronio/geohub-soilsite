// Stampa A4 del rapporto di prova (specifica approvata il 02/12/2026): costruzione del documento dai dati di
// modello/stampa.js. Ogni testo entra come nodo di testo (mai come HTML). Il profilo si disegna su un grafico
// temporaneo a misura fissa, si converte in immagine PNG e il grafico si distrugge. Nulla si salva.
import { creaGrafico, aggiornaGrafico, disegnaLegenda, disegnaLegendaRetini, creaGraficoCptm, aggiornaGraficoCptm } from "./grafico.js";

const el = (t, cls, ...f) => { const e = document.createElement(t); if (cls) e.className = cls; e.append(...f); return e; };
const tabella = (cls, t) => el("table", cls,
  el("thead", "", el("tr", "", ...t.intestazione.map((h) => el("th", "", h)))),
  el("tbody", "", ...t.righe.map((r) => el("tr", "", ...r.map((c) => el("td", "", c))))));
// v1.0.1: sintesi per strato a 8 colonne, riga di titolo per strato, nota con motivi e avvisi sotto il parametro
export const testoNota = (r) => [r.motivi.length ? `Motivi dei «—»: ${r.motivi.join("; ")}` : "", r.avvisi.length ? `Avvisi: ${r.avvisi.join("; ")}` : ""].filter(Boolean).join(" · ");
const tabellaGruppi = (cls, t) => el("table", cls,
  el("thead", "", el("tr", "", ...t.intestazione.map((h) => el("th", "", h)))),
  ...t.gruppi.map((g) => el("tbody", "st-gruppo",
    el("tr", "st-strato", (() => { const c = el("th", "", g.titolo); c.colSpan = t.intestazione.length; return c; })()),
    ...g.righe.flatMap((r) => { const riga = el("tr", "", ...r.celle.map((c) => el("td", "", c))), n = testoNota(r);
      if (!n) return [riga];
      const c = el("td", "st-nota-riga", n); c.colSpan = t.intestazione.length; riga.classList.add("con-nota");
      return [riga, el("tr", "st-nota-par", c)]; }))));
const coppie = (righe) => el("table", "st-kv", el("tbody", "", ...righe.map(([k, v]) => el("tr", "", el("th", "", k), el("td", "", v)))));

/** Immagine PNG del profilo: grafico temporaneo 680 × 860 px (densità 2), distrutto dopo la conversione. */
function immagineProfilo(profilo, colonna) {
  const box = el("div", "stampa-tela"), tela = el("canvas");
  box.append(tela); document.body.append(box);
  const g = creaGrafico(tela, { devicePixelRatio: 2 });
  aggiornaGrafico(g, profilo, colonna);
  const url = g.toBase64Image("image/png");
  // posizione della colonna nell'immagine (px dell'immagine, densità 2), per i controlli
  const c = g.$colonna, k = 2, f = c.fasce, Y = (z) => g.scales.y.getPixelForValue(z) * k;
  const geom = { x0: c.x0 * k, x1: c.x1 * k, y1m: f[0] ? (f[0].y0 + f[0].y1) : null, y2a: f[1] ? f[1].y0 * k : null, y2b: f[1] ? f[1].y1 * k : null,
    yFalda: colonna?.falda ? Y(colonna.falda.quota) : null };
  g.destroy(); box.remove();
  const img = el("img", "profilo"); img.alt = "Colonna stratigrafica e profilo di N con la profondità"; img.src = url;
  return { img, geom };
}

/** Immagini PNG dei tre pannelli CPTM (q_c, f_s, R_f): grafici temporanei, il primo con la colonna stratigrafica, distrutti dopo la conversione. */
function immaginiProfiloCptm(profilo, colonna) {
  const k = 2, imgs = []; let geom = null;
  profilo.pannelli.forEach((pann, i) => {
    const box = el("div", i === 0 ? "stampa-tela stampa-tela-cptm1" : "stampa-tela stampa-tela-cptm"), tela = el("canvas");
    box.append(tela); document.body.append(box);
    const g = creaGraficoCptm(tela, i === 0, { devicePixelRatio: k });
    aggiornaGraficoCptm(g, profilo, pann, i === 0 ? colonna : null);
    const url = g.toBase64Image("image/png");
    if (i === 0) { const c = g.$colonna, f = c.fasce; geom = { x0: c.x0 * k, x1: c.x1 * k, y1m: f[0] ? (f[0].y0 + f[0].y1) : null, y2a: f[1] ? f[1].y0 * k : null, y2b: f[1] ? f[1].y1 * k : null, yFalda: null }; }
    g.destroy(); box.remove();
    const img = el("img", "profilo-cptm"); img.alt = `Profilo di ${["q_c", "f_s", "R_f"][i]} con la profondità`; img.src = url; imgs.push(img);
  });
  return { imgs, geom };
}

// Intestazione e piè di pagina su ogni pagina (margini di pagina CSS) con un foglio di stile costruito via CSSOM,
// ammesso dalla CSP; i testi dell'utente sono racchiusi in stringhe CSS con i caratteri speciali neutralizzati.
const foglio = new CSSStyleSheet();
document.adoptedStyleSheets = [...document.adoptedStyleSheets, foglio];
const str = (t, max = 90) => { t = String(t ?? "").replace(/[\u0000-\u001f\u007f]/g, " "); if (t.length > max) t = t.slice(0, max - 1) + "…"; return '"' + t.replace(/[\\"]/g, "\\$&") + '"'; };
function margini(d) {
  const font = "font-family:Arial, Helvetica, sans-serif; font-size:7pt; color:#444;";
  foglio.replaceSync("@page{" +
    `@top-left{content:${str(d.intestazione.titolo)}; ${font}}` +
    `@top-right{content:${str(`${d.intestazione.cantiere} · prova ${d.intestazione.id}`)}; ${font}}` +
    `@bottom-left{content:${str(d.piede, 120)}; ${font}}` +
    `@bottom-right{content:"pag. " counter(page) " di " counter(pages); ${font}}}`);
}

/** Righe di immagini PNG dei profili dei parametri (v1.0, D1 b; N4 e R2 del secondo audit): al massimo 4 pannelli per riga,
 *  righe equilibrate (5 → 3 + 2), colonna stratigrafica all'inizio di ogni riga; pannelli bassi perché le righe stiano in una pagina. */
function righeParametri(profili, base, colonna) {
  const nRighe = Math.ceil(profili.length / 4), perRiga = Math.ceil(profili.length / nRighe), righe = [];
  profili.forEach((pann, i) => {
    const primo = i % perRiga === 0;
    const box = el("div", primo ? "stampa-tela stampa-tela-param1" : "stampa-tela stampa-tela-param"), tela = el("canvas");
    box.append(tela); document.body.append(box);
    const g = creaGraficoCptm(tela, primo, { devicePixelRatio: 2 });
    aggiornaGraficoCptm(g, base, pann, primo ? colonna : null);
    const url = g.toBase64Image("image/png"); g.destroy(); box.remove();
    const img = el("img", primo ? "profilo-param primo" : "profilo-param"); img.alt = `Profilo di ${pann.etichetta} con la profondità`; img.src = url;
    if (primo) righe.push(el("div", "st-param-riga")); righe.at(-1).append(img);
  });
  return righe;
}

/** Riempie il contenitore con il documento; se la stampa è bloccata mostra solo il motivo. */
export function costruisciStampa(contenitore, d) {
  margini(d);
  if (d.bloccata) { contenitore.replaceChildren(el("p", "st-blocco", d.bloccata)); return null; }
  let geom = null;
  const parti = [el("div", "st-testata", el("h1", "st-titolo", d.titolo),
    el("p", "st-sotto", `${d.intestazione.cantiere} · prova ${d.intestazione.id}`))];
  for (const s of d.sezioni) {
    const sez = el("section", "st-sez", el("h2", "st-h", s.titolo));
    if (s.parametri) {
      sez.append(el("p", "st-dichiarazione st-avvertenza", s.avvertenza), ...s.dichiarazioni.map((t) => el("p", "st-dichiarazione", t)),
        el("h3", "st-h3", "Ingressi dichiarati per strato"), tabella("st-tab ingressi", s.ingressi),
        el("h3", "st-h3", "Sintesi per strato"), tabellaGruppi("st-tab sintesi", s.sintesiStrati), el("p", "st-nota", s.nota),
        el("div", "st-param-pannelli", ...righeParametri(s.profili, s.base, s.colonna)),
        el("h3", "st-h3", "Quadro delle correlazioni"), tabella("st-tab", s.quadro), el("p", "st-nota", s.conferma));
      sez.classList.add("st-parametri"); parti.push(sez); continue;
    }
    if (s.righe) sez.append(coppie(s.righe));
    if (s.testo) sez.append(el("p", "st-dichiarazione", s.testo));
    if (s.profilo && s.cptm) {
      const legR = el("ul", "legenda legenda-retini"); disegnaLegendaRetini(legR, s.colonna.legenda);
      const im = immaginiProfiloCptm(s.profilo, s.colonna); geom = im.geom;
      sez.classList.add("st-profilo");
      sez.append(el("figure", "", el("div", "st-cptm-pannelli", ...im.imgs), legR), el("p", "st-nota", s.dichiarazioneRetini), el("p", "st-nota", s.descrizione));
    } else if (s.profilo) {
      const leg = el("ul", "legenda"); disegnaLegenda(leg);
      const legR = el("ul", "legenda legenda-retini"); disegnaLegendaRetini(legR, s.colonna.legenda);
      const im = immagineProfilo(s.profilo, s.colonna); geom = im.geom;
      sez.classList.add("st-profilo");
      sez.append(el("figure", "", im.img, leg, legR), el("p", "st-nota", s.dichiarazioneRetini));
      if (s.nota) sez.append(el("p", "st-nota", s.nota));
      sez.append(el("p", "st-nota", s.descrizione));
    } else if (s.istogrammi) {
      sez.append(s.tabella.righe.length ? tabella("st-tab stat", s.tabella) : el("p", "st-nota", "Nessuno strato dichiarato."),
        el("p", "st-nota", s.esclusioni), el("p", "st-nota", s.soglie), el("p", "st-nota", s.definizioni),
        // v1.0.4: R_pd per strato nel rapporto
        ...(s.rpd ? [el("h3", "st-h3", s.rpd.titolo), s.rpd.tabella.righe.length ? tabella("st-tab stat", s.rpd.tabella) : el("p", "st-nota", "Nessuno strato dichiarato."),
          el("p", "st-nota", s.rpd.nota)] : []),
        el("div", "st-isto", ...s.istogrammi.map((h) => {
          const top = Math.max(...h.classi.map((k) => k.conteggio));
          return el("div", "isto", el("h4", "", h.titolo), ...h.classi.map((k) => {
            const barra = el("span", "barra"); barra.style.width = `${(k.conteggio / top) * 100}%`; // CSSOM: ammesso dalla CSP
            return el("div", "riga-isto", el("span", "classe", k.etichetta), el("span", "fondo", barra), el("span", "conteggio", String(k.conteggio)));
          }));
        })));
    } else if (s.tabella) {
      const vuota = !s.tabella.righe.length;
      sez.append(vuota ? el("p", "st-nota", "Nessuno strato dichiarato.") : tabella(s.falda ? "st-tab" : "st-tab letture", s.tabella));
      if (s.falda) sez.append(el("p", "st-nota", `Falda: ${s.falda}.`));
      if (s.descrizione) sez.append(el("p", "st-nota", s.descrizione));
      if (s.dichiarazioni) sez.append(el("ul", "st-lista st-dichiarazioni", ...s.dichiarazioni.map((a) => el("li", "", a))));
    }
    if (s.differenze) { sez.classList.add("st-differenze"); sez.append(el("p", "st-nota", s.intro), el("ol", "st-lista", ...s.voci.map((a) => el("li", "", a)))); } // v1.0.4, voce 3
    if (s.dicitura) {
      sez.append(el("h3", "st-h3", "Avvisi"), s.avvisi.length ? el("ul", "st-lista", ...s.avvisi.map((a) => el("li", "", a))) : el("p", "st-nota", "Nessun avviso."));
      if (s.note.length) sez.append(el("h3", "st-h3", "Note"), el("ul", "st-lista", ...s.note.map((a) => el("li", "", a))));
      sez.append(el("p", "st-dicitura", s.dicitura));
    }
    parti.push(sez);
  }
  parti.push(el("p", "st-piede", d.piede));
  contenitore.replaceChildren(...parti);
  return geom;
}
