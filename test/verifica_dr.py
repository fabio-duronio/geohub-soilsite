"""Controllo indipendente di Dr (specifica approvata il 10/12/2026, claude/soilsite-dr-specifica.md).

Ricalcola in Python, senza usare il codice di SoilSite, Dr = sqrt((N1)60,E / 60) per 3000 prove casuali e lo confronta
con moduli/dr.js, compresi gli avvisi non bloccanti (Dr fuori da 0,35-0,85; sigma'v0 fuori da 49-245 kPa; Skempton 1986,
Geotechnique 36(3), p. 444 e p. 446) e il motivo quando manca (N1)60,E.
(N1)60,E = C_N * N60,E. Fonti: Skempton (1986), Geotechnique 36(3), p. 443, eq. (18): N1 = C_N * N; N60,E = N_SPT,eq * E_R / 60
(Skempton 1986, p. 430, eq. 8); C_N = min((100 / sigma'v0) ** 0,5; 1,7), avviso per 200 < sigma'v0 <= 300 kPa,
nessun valore oltre 300 kPa (Youd, Idriss et al. 2001, p. 820, eq. 9). Ricostruiti qui in modo indipendente:
sigma'v0 (gamma sopra la falda, gamma_sat sotto, u0 = 9,81 * (z - z_w)), beta (EN ISO 22476-2, Allegato E, eq. E.3, m' = 0;
SPT di riferimento AGI 1977, par. 8.1), tratto unico del 03/12/2026, D6 (|Delta - passo| <= 1 mm), E_R valido con origine
e motivazione. Senza valore c'e' sempre un motivo, mai 0 inventato.
Poi introduce apposta tre errori in copie temporanee e verifica che il confronto li rilevi:
radice omessa; A = 55; avviso di sigma'v0 perso.
Uso (dalla cartella soilsite): python3 test/verifica_dr.py
"""
import json
import math
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
random.seed(20261210)
GW = 9.81
A_SPT = math.pi / 4 * 0.051 ** 2
Q_SPT = 63.5 * 0.76 / (A_SPT * 0.30)  # g si elide nel rapporto
STATI = ["valida"] * 6 + ["preforo", "rifiuto", "mancante"]
NATURE = ["", "sabbia", "ghiaia sabbiosa", "sabbia limosa", "argilla", "torba", "limo argilloso"]


def prova_casuale():
    s = {
        "m_maglio_kg": random.choice([30, 50, 63.5, 73]),
        "h_caduta_m": random.choice([0.5, 0.75, 0.76]),
        "A_punta_m2": random.choice([0.0015, 0.002, math.pi / 4 * 0.0508 ** 2]),
        "passo_m": random.choice([0.1, 0.2, 0.3]),
        "E_R_percento": random.choice([None, 45, 60, 72.5, 100, 101]) if random.random() < 0.3
        else round(random.uniform(30, 100), 2),
        "E_R_origine": random.choice(["misurato", "dichiarato", "misurato", None]),
        "E_R_motivazione": random.choice(["certificato", "dichiarazione", "certificato", ""]),
    }
    tagli = sorted(random.sample([round(x * 0.5, 1) for x in range(1, 50)], random.randint(0, 2)))
    limiti = [0.0] + tagli + [40.0]
    strati = []
    for i in range(len(limiti) - 1):
        g = random.choice([15, 17, 18.5, 19, 20, 22])
        strati.append({"id": str(i + 1), "z_da_m": limiti[i], "z_a_m": limiti[i + 1],
                       "natura": random.choice(NATURE),
                       "gamma_kN_m3": g, "gamma_sat_kN_m3": g + random.choice([0, 0.5, 1, 2]), "note": ""})
    falda = {"quota_m": None, "non_rilevata": False, "note": ""}
    k = random.random()
    if k < 0.2:
        falda["non_rilevata"] = True
    elif k < 0.92:
        falda["quota_m"] = random.choice([0, 0.5, 1, 2.3, 5, 10, 20])
    letture, z = [], 0.0
    for _ in range(random.randint(0, 14)):
        salto = random.choice([0, 0, 0, 1, 3, 8])  # righe distanziate per coprire sigma'v0 fino a oltre 300 kPa
        z = round(z + salto + s["passo_m"] + random.choice([0, 0, 0, 0.0005, 0.005]), 4)
        if salto:
            letture.append({"z_m": round(z - s["passo_m"], 4), "N": None, "Nr": None, "stato": "mancante"})
        stato = random.choice(STATI)
        n = random.choice([None, 0, 1, 5, 12, 25, 50]) if stato == "valida" else None
        letture.append({"z_m": z, "N": n, "Nr": 0 if stato == "valida" else None, "stato": stato})
    return {"strumento": s, "strati": strati, "falda": falda, "letture": letture}


def beta(s):
    m, h, a, d = (s[k] for k in ["m_maglio_kg", "h_caduta_m", "A_punta_m2", "passo_m"])
    return (m * h / (a * d)) / Q_SPT


def er_valido(s):
    e = s.get("E_R_percento")
    if not isinstance(e, (int, float)) or not math.isfinite(e) or e <= 0 or e > 100:
        return None
    if s.get("E_R_origine") not in ("misurato", "dichiarato") or not str(s.get("E_R_motivazione") or "").strip():
        return None
    return e


def n60e(p):
    b, e = beta(p["strumento"]), er_valido(p["strumento"])
    fondo = max([0.0] + [r["z_m"] for r in p["letture"] if r["stato"] == "preforo"])
    out, z_prec, prima = [], None, True
    for r in p["letture"]:
        if r["stato"] != "valida":
            z_prec = r["z_m"]
            out.append(None)
            continue
        inizio = fondo if z_prec is None else z_prec
        z_prec = r["z_m"]
        definito = not (prima and fondo > r["z_m"] + 1e-9)
        prima = False
        delta = r["z_m"] - inizio
        ok = (e is not None and r["N"] is not None and definito and delta > 1e-9
              and abs(delta - p["strumento"]["passo_m"]) <= 0.001 + 1e-9)
        out.append(b * r["N"] * e / 60 if ok else None)
    return out


def sigma_eff(p, z):
    f = p["falda"]
    if f["quota_m"] is not None:
        zw = f["quota_m"]
    elif f["non_rilevata"]:
        zw = math.inf
    else:
        return None
    if z > p["strati"][-1]["z_a_m"]:
        return None  # oltre l'ultimo strato: tensioni non calcolate
    sv = 0.0
    for s in p["strati"]:
        a, b = s["z_da_m"], min(s["z_a_m"], z)
        if b <= a:
            break
        sopra = min(b, max(a, zw))
        sv += s["gamma_kN_m3"] * (sopra - a) + s["gamma_sat_kN_m3"] * (b - sopra)
    return sv - GW * max(0.0, z - zw)


def cn(s):
    if s is None or s <= 0 or s > 300:
        return None, False
    return min(math.sqrt(100 / s), 1.7), s > 200


AV_DR = "Dr fuori da 0,35–0,85: estensione della correlazione (Skempton 1986, p. 446)"
AV_SV = "σ′v0 fuori da 49–245 kPa: estensione della correlazione (Skempton 1986, p. 446)"
AV_100 = "Dr > 100 %: oltre il limite fisico, estrapolazione oltre il campo di validità (Skempton 1986, p. 446)"
AV_N0 = "N = 0: avanzamento senza colpi"
AV_COE = ("strato con componente coesiva o organica (argilla, limo o torba): C_N, (N1)60,E e Dr "
          "(Skempton 1986; Youd, Idriss et al. 2001, da Liao & Whitman 1986) valgono solo per sabbie")
COESIVE = re.compile(r"^(lim(o|i|os[oaei])|argill(a|e|os[oaei])|torb(a|e|os[oaei]))$")


def coesivo(p):
    """Per lettura: strato coesivo/organico se il tratto [z riga precedente (o fondo preforo); z] sta in un solo strato."""
    prefori = [r["z_m"] for r in p["letture"] if r["stato"] == "preforo"]
    out, prec = [], None
    for r in p["letture"]:
        a = max([0.0] + prefori) if prec is None else prec
        b, prec = r["z_m"], r["z_m"]
        s = next((s for s in p["strati"] if s["z_da_m"] <= a + 1e-9 and b <= s["z_a_m"] + 1e-9), None)
        out.append(bool(s) and r["stato"] == "valida" and b > a + 1e-9
                   and any(COESIVE.match(w) for w in re.split("[^a-z]+", s["natura"].lower())))
    return out


def atteso(p):
    """Per lettura: [Dr | None, avvisi Dr (o None se Dr ai limiti), avviso sigma (o None se ai limiti), motivo presente]."""
    out = []
    for r, n, co in zip(p["letture"], n60e(p), coesivo(p)):
        s = sigma_eff(p, r["z_m"])
        c, _ = cn(s)
        if n is None or c is None or r["N"] == 0:  # v1.0.2 (audit 4, D1): N = 0 → «—» con motivo
            out.append([None, False, False, True])
            continue
        d = math.sqrt(c * n / 60)
        fd = None if min(abs(d - 0.35), abs(d - 0.85)) < 1e-12 else (d < 0.35 or d > 0.85)
        fs = None if min(abs(s - 49), abs(s - 245)) < 1e-9 else (s < 49 or s > 245)
        f100 = None if abs(d - 1) < 1e-12 else d > 1
        out.append([d, fd, fs, False, r["N"] == 0, f100, co])
    return out


def confronta(prove, radice_moduli):
    env = dict(os.environ, SOILSITE_RADICE=str(radice_moduli) + "/")
    esito = subprocess.run(["node", str(RADICE / "test/supporto/calcola_dr.mjs")], input=json.dumps(prove),
                           capture_output=True, text=True, check=True, env=env)
    calc = json.loads(esito.stdout)
    differenze = []
    for p, c in zip(prove, calc, strict=True):
        for a, b in zip(atteso(p), c, strict=True):
            valore, avviso, motivo = b
            parti = (avviso or "").split(" · ") if avviso else []
            uguale = (a[0] is None) == (valore is None) and (
                a[0] is None or math.isclose(a[0], valore, rel_tol=1e-12, abs_tol=1e-12))
            if a[0] is None:
                uguale = uguale and avviso is None and motivo
            else:
                uguale = uguale and not motivo and set(parti) <= {AV_DR, AV_100, AV_SV, AV_COE}
                if a[5]:
                    uguale = uguale and AV_100 in parti and AV_DR not in parti
                elif a[5] is False:
                    uguale = uguale and AV_100 not in parti and (a[1] is None or a[1] == (AV_DR in parti))
                uguale = uguale and (a[2] is None or a[2] == (AV_SV in parti))
                uguale = uguale and AV_N0 not in parti and a[6] == (AV_COE in parti)
                uguale = uguale and (not parti or avviso == " · ".join(x for x in (AV_DR, AV_100, AV_SV, AV_COE) if x in parti))
            if not uguale:
                differenze.append((a, b))
    return differenze, calc


prove = [prova_casuale() for _ in range(3000)]
diff, calc = confronta(prove, RADICE)
if diff:
    for d in diff[:10]:
        print("differenza (atteso, calcolato):", d)
    print(f"FALLITO: {len(diff)} letture diverse")
    sys.exit(1)
tutti = [x for righe in calc for x in righe]
assert all(x[0] is not None or x[2] for x in tutti), "valore assente senza motivo"
n_val = sum(1 for x in tutti if x[0] is not None)
n_dr = sum(1 for x in tutti if x[1] and AV_DR in x[1])
n_sv = sum(1 for x in tutti if x[1] and AV_SV in x[1])
n_ok = sum(1 for x in tutti if x[0] is not None and x[1] is None)
n_100 = sum(1 for x in tutti if x[1] and AV_100 in x[1])
n_n0 = sum(1 for x in tutti if x[0] is None and x[2] == "N = 0: correlazione non applicabile")
n_coe = sum(1 for x in tutti if x[1] and AV_COE in x[1])
assert n_val and n_dr and n_sv and n_ok and n_100 and n_n0 and n_coe, (n_val, n_dr, n_sv, n_ok, n_100, n_n0, n_coe)
print(f"ok verifica_dr.py: 3000 prove, {len(tutti)} letture ({n_val} con Dr, {n_ok} nel campo, {n_dr} con avviso di Dr, "
      f"{n_sv} con avviso di σ′v0) coincidenti")

MUTAZIONI = [
    ("radice omessa", "moduli/dr.js", "Math.sqrt(n1 / A_DR)", "(n1 / A_DR)"),
    ("A = 55", "moduli/dr.js", "export const A_DR = 60;", "export const A_DR = 55;"),
    ("avviso di σ′v0 perso", "moduli/dr.js", "const fuoriSv = s < SV_MIN_KPA || s > SV_MAX_KPA;", "const fuoriSv = false;"),
]
for nome, file, originale, mutato in MUTAZIONI:
    with tempfile.TemporaryDirectory() as tmp:
        for d in ["moduli", "modello", "catalogo"]:
            shutil.copytree(RADICE / d, Path(tmp) / d)
        shutil.copy(RADICE / "package.json", Path(tmp) / "package.json")
        f = Path(tmp) / file
        testo = f.read_text(encoding="utf-8")
        if testo.count(originale) != 1:
            print(f"FALLITO: espressione per la mutazione «{nome}» non trovata in {file}")
            sys.exit(1)
        f.write_text(testo.replace(originale, mutato), encoding="utf-8")
        mutate, _ = confronta(prove, Path(tmp))
    if not mutate:
        print(f"FALLITO: la mutazione «{nome}» non è stata rilevata")
        sys.exit(1)
    print(f"ok mutazione «{nome}» rilevata su {len(mutate)} letture")
