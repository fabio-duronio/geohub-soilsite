"""Controllo indipendente di C_N (specifica approvata il 09/12/2026, claude/soilsite-n1-specifica.md).

Ricalcola in Python, senza usare il codice di SoilSite, sigma'v0 (strati con gamma sopra la falda e gamma_sat sotto,
u0 = 9,81 * (z - z_w), falda dichiarata, non rilevata o assente) e
C_N = min((100 / sigma'v0) ** 0,5; 1,7) per 3000 prove casuali, e lo confronta con moduli/cn.js.
Fonte operativa: Youd, Idriss et al. (2001), J. Geotech. Geoenviron. Eng. 127(10), 817–833, p. 820, eq. 9 (Liao & Whitman 1986a: citazione indiretta).
Regole: avviso per 200 < sigma'v0 <= 300 kPa; nessun valore oltre 300 kPa; sigma'v0 assente, nulla, negativa
o non numerica: nessun valore e un motivo, mai 0.
Poi introduce apposta tre errori in copie temporanee e verifica che il confronto li rilevi:
tetto 2,0 invece di 1,7; avviso anche a 200 kPa esatti; blocco oltre 300 kPa tolto.
Uso (dalla cartella soilsite): python3 test/verifica_cn.py
"""
import json
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
random.seed(20261209)
GW = 9.81


def prova_casuale():
    tagli = sorted(random.sample([round(x * 0.5, 1) for x in range(1, 50)], random.randint(0, 2)))
    limiti = [0.0] + tagli + [25.0]
    strati = []
    for i in range(len(limiti) - 1):
        g = random.choice([15, 17, 18.5, 19, 20, 22])
        gs = g + random.choice([0, 0.5, 1, 2])
        strati.append({"id": str(i + 1), "z_da_m": limiti[i], "z_a_m": limiti[i + 1], "natura": "",
                       "gamma_kN_m3": g, "gamma_sat_kN_m3": gs, "note": ""})
    falda = {"quota_m": None, "non_rilevata": False, "note": ""}
    k = random.random()
    if k < 0.15:
        falda["non_rilevata"] = True
    elif k < 0.9:
        falda["quota_m"] = random.choice([0, 0.5, 1, 2.3, 5, 10, 20])
    stati = ["valida"] * 5 + ["preforo", "rifiuto", "mancante"]
    letture = []
    for _ in range(random.randint(0, 12)):
        z = round(random.uniform(0, 24), 3)
        stato = random.choice(stati)
        letture.append({"z_m": z, "N": 5 if stato == "valida" else None, "Nr": 0 if stato == "valida" else None, "stato": stato})
    return {"strati": strati, "falda": falda, "letture": letture}


def sigma_eff(p, z):
    f = p["falda"]
    if f["quota_m"] is not None:
        zw = f["quota_m"]
    elif f["non_rilevata"]:
        zw = math.inf
    else:
        return None
    sv = 0.0
    for s in p["strati"]:
        a, b = s["z_da_m"], min(s["z_a_m"], z)
        if b <= a:
            break
        sopra = min(b, max(a, zw))
        sv += s["gamma_kN_m3"] * (sopra - a) + s["gamma_sat_kN_m3"] * (b - sopra)
    return sv - GW * max(0.0, z - zw)


def cn(s):
    """[valore, avviso, motivo] attesi."""
    if not isinstance(s, (int, float)) or isinstance(s, bool) or not math.isfinite(s) or s <= 0:
        return [None, False, True]
    if s > 300:
        return [None, False, True]
    return [min(math.sqrt(100 / s), 1.7), s > 200, False]


prove = [prova_casuale() for _ in range(3000)]
VALORI = [200, 200.000001, 199.999999, 300, 300.000001, 34.6, 34.602, 0, -0.001, -50, "NaN", "100", None, 1e-9, 1e6]
VALORI += [round(random.uniform(0, 400), 4) for _ in range(3000)]


def confronta(radice_moduli):
    env = dict(os.environ, SOILSITE_RADICE=str(radice_moduli) + "/")
    esito = subprocess.run(["node", str(RADICE / "test/supporto/calcola_cn.mjs")],
                           input=json.dumps({"prove": prove, "valori": VALORI}),
                           capture_output=True, text=True, check=True, env=env)
    calc = json.loads(esito.stdout)
    attesi = [[cn(sigma_eff(p, r["z_m"])) if sigma_eff(p, r["z_m"]) is not None else [None, False, True]
               for r in p["letture"]] for p in prove]
    coppie = [x for a, c in zip(attesi, calc["prove"], strict=True) for x in zip(a, c, strict=True)]
    coppie += list(zip([cn(float("nan") if v == "NaN" else v) for v in VALORI], calc["valori"], strict=True))
    diff = []
    for a, c in coppie:
        uguale = (a[0] is None) == (c[0] is None) and (a[0] is None or math.isclose(a[0], c[0], rel_tol=1e-12, abs_tol=0))
        if not uguale or a[1] != c[1] or a[2] != c[2]:
            diff.append((a, c))
    return diff, calc


diff, calc = confronta(RADICE)
if diff:
    for d in diff[:10]:
        print("differenza (atteso, calcolato):", d)
    print(f"FALLITO: {len(diff)} casi diversi")
    sys.exit(1)
tutti = [x for righe in calc["prove"] for x in righe] + calc["valori"]
assert all(x[0] is None or x[0] <= 1.7 for x in tutti), "valore oltre 1,7"
assert all(x[0] is not None or x[2] for x in tutti), "valore assente senza motivo"
assert all(x[0] != 0 for x in tutti), "C_N = 0"
n_val = sum(1 for x in tutti if x[0] is not None)
print(f"ok verifica_cn.py: 3000 prove, {len(tutti)} casi ({n_val} con C_N, "
      f"{sum(1 for x in tutti if x[1])} con avviso) coincidenti")

MUTAZIONI = [
    ("tetto 2,0 invece di 1,7", "moduli/cn.js", "export const CN_MAX = 1.7;", "export const CN_MAX = 2.0;"),
    ("avviso anche a 200 kPa esatti", "moduli/cn.js", "s > SOGLIA_AVVISO_KPA", "s >= SOGLIA_AVVISO_KPA"),
    ("blocco oltre 300 kPa tolto", "moduli/cn.js", "if (s > SOGLIA_BLOCCO_KPA)", "if (false)"),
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
        mutate, _ = confronta(Path(tmp))
    if not mutate:
        print(f"FALLITO: la mutazione «{nome}» non è stata rilevata")
        sys.exit(1)
    print(f"ok mutazione «{nome}» rilevata su {len(mutate)} casi")
