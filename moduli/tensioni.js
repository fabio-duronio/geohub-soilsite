// GeoHub-SoilSite — tensioni verticali geostatiche per lettura (specifica approvata il 08/12/2026,
// claude/soilsite-tensioni-specifica.md). Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// Fonte: AGI 1977, «Raccomandazioni sulla programmazione ed esecuzione delle indagini geotecniche», Simboli e definizioni:
//   σ′ = σ − u (p. 93); h = u/γw + z (p. 95) → in regime idrostatico u0(z) = γw · max(0; z − z_w).
//   σv0(z) = Σ γ_i · Δz_i dal piano campagna a z, con γ sopra la falda e γsat sotto (lo strato tagliato dalla falda si divide).
// Unità: z in m, γ in kN/m³, tensioni in kPa. Profondità positive verso il basso dal piano campagna.
// Convenzioni: profondità di calcolo = z registrata della lettura; tutte le righe con z valida; falda unica idrostatica.
// Falda non dichiarata: σv0 con γ su tutta la verticale, u0 e σ′v0 non calcolate. «Falda non rilevata»: u0 = 0.
// Controlli bloccanti: γsat ≤ γw o γsat < γ in uno strato. Avviso di unità (non bloccante) fuori da 11–27 kN/m³:
// soglia operativa dell'app, non limite normativo. Nulla si salva.
export const GAMMA_W = 9.81; // kN/m³
export const PLAUSIBILITA_GAMMA = Object.freeze({ min: 11, max: 27 }); // kN/m³, scelta operativa
export const DICHIARAZIONE_TENSIONI = "Tensioni verticali alla profondità z della lettura: σv0 = Σ γ·Δz (γ sopra la falda, γsat sotto); " +
  "u0 = γw·(z − z_w) sotto la falda, con γw = 9,81 kN/m³, falda unica in regime idrostatico; σ′v0 = σv0 − u0 " +
  "(AGI 1977, Simboli e definizioni, pp. 93 e 95). Falde sospese e artesiane non sono considerate.";

const EPS = 1e-9;
const num = (x) => typeof x === "number" && Number.isFinite(x);
const fmt = (x) => { let s = String(Math.round(x * 1000) / 1000); if (!s.includes(".")) s += ".0"; return s.replace(".", ","); };

/** Controlli sugli strati e sulla falda, comuni a tutte le profondità. */
function quadro(p) {
  const strati = [...(p.strati ?? [])].filter((s) => num(s.z_da_m) && num(s.z_a_m) && s.z_a_m > s.z_da_m)
    .sort((a, b) => a.z_da_m - b.z_da_m);
  const errori = [], avvisi = [], dichiarazioni = [DICHIARAZIONE_TENSIONI];
  for (const s of strati) {
    const g = s.gamma_kN_m3, gs = s.gamma_sat_kN_m3;
    if (num(gs) && gs <= GAMMA_W) errori.push(`Tensioni: strato ${s.id}, γsat ≤ γw (9,81 kN/m³): tensioni non calcolate.`);
    else if (num(gs) && num(g) && gs < g) errori.push(`Tensioni: strato ${s.id}, γsat < γ: tensioni non calcolate.`);
    for (const [k, nome] of [["gamma_kN_m3", "γ"], ["gamma_sat_kN_m3", "γsat"]])
      if (num(s[k]) && (s[k] < PLAUSIBILITA_GAMMA.min || s[k] > PLAUSIBILITA_GAMMA.max))
        avvisi.push(`Strato ${s.id}: ${nome} = ${String(s[k]).replace(".", ",")} kN/m³ fuori da 11–27 kN/m³: controllare l'unità (scelta operativa, non limite normativo).`);
  }
  const f = p.falda ?? {};
  let zw = null;
  if (num(f.quota_m)) zw = f.quota_m;
  else if (f.non_rilevata === true) { zw = Infinity; dichiarazioni.push("Falda non rilevata entro la profondità della prova: u0 = 0."); }
  else avvisi.push("Falda non dichiarata: σv0 calcolata con γ su tutta la verticale; u0 e σ′v0 non calcolate.");
  return { strati, zw, errori, avvisi, dichiarazioni };
}

function calcola(q, z) {
  const vuoto = (motivo) => ({ sigma_v0: null, u0: null, sigma_v0_eff: null, motivo });
  if (!num(z) || z < 0) return vuoto("profondità non valida");
  if (q.errori.length) return vuoto("pesi di volume non coerenti (vedi avvisi)");
  if (!q.strati.length) return vuoto("nessuno strato dichiarato");
  const zw = q.zw ?? Infinity; // falda non dichiarata: γ su tutta la verticale (σv0 soltanto)
  let sv = 0, cima = 0;
  for (const s of q.strati) {
    if (cima >= z - EPS) break;
    if (s.z_da_m > cima + EPS) return vuoto(`lacuna negli strati da ${fmt(cima)} a ${fmt(s.z_da_m)} m`);
    const a = cima, b = Math.min(s.z_a_m, z), sopra = Math.min(b, Math.max(a, zw));
    const gSopra = s.gamma_kN_m3;
    const gSotto = s.gamma_sat_kN_m3;
    if (sopra > a + EPS) { if (!num(gSopra)) return vuoto(`γ dello strato ${s.id} da inserire`); sv += gSopra * (sopra - a); }
    if (b > sopra + EPS) { if (!num(gSotto)) return vuoto(`γsat dello strato ${s.id} da inserire`); sv += gSotto * (b - sopra); }
    cima = s.z_a_m;
  }
  if (cima < z - EPS) return vuoto(`profondità oltre l'ultimo strato (${fmt(cima)} m)`);
  if (q.zw === null) return { sigma_v0: sv, u0: null, sigma_v0_eff: null, motivo: null };
  const u = GAMMA_W * Math.max(0, z - q.zw);
  return { sigma_v0: sv, u0: u, sigma_v0_eff: sv - u, motivo: null };
}

/** Tensioni a una profondità z (m). */
export const tensioneA = (p, z) => calcola(quadro(p), z);

/** Tensioni per ogni lettura (tutte le righe, di qualunque stato), con errori, avvisi e dichiarazioni. */
export function tensioniLetture(p) {
  const q = quadro(p);
  const righe = (p.letture ?? []).map((r) => ({ z: r.z_m, ...calcola(q, r.z_m) }));
  const motivi = [];
  righe.forEach((r) => { if (r.motivo && !q.errori.length && !motivi.some((m) => m.motivo === r.motivo)) motivi.push({ z: r.z, motivo: r.motivo }); });
  const avvisi = [...q.errori, ...q.avvisi, ...motivi.map((m) => `Tensioni non calcolate da z = ${num(m.z) ? fmt(m.z) : "?"} m: ${m.motivo}.`)];
  return { righe, errori: q.errori, avvisi, dichiarazioni: q.dichiarazioni };
}
