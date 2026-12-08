"""Controllo indipendente del coefficiente β (specifica approvata il 08/12/2026, claude/soilsite-beta-specifica.md).

Ricalcola in Python, senza usare il codice di SoilSite, β per 5000 strumenti casuali (con dati mancanti o nulli)
e lo confronta con moduli/beta.js.
Formula: EN ISO 22476-2, Allegato E, eq. E.3, con m' = 0 in entrambe le prove (convenzione C1):
beta = [m g h / (A delta)]_DP / [m g h / (A delta)]_SPT; SPT di riferimento AGI 1977, par. 8.1:
63,5 kg, 0,76 m, diametro esterno 51 mm, avanzamento 0,30 m.
Poi introduce apposta due errori in copie temporanee e verifica che il confronto li rilevi:
caduta SPT 0,75 m invece di 0,76 m; avanzamento SPT 0,15 m invece di 0,30 m.
Uso (dalla cartella soilsite): python3 test/verifica_beta.py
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
random.seed(20261208)
A_SPT = math.pi / 4 * 0.051 ** 2
Q_SPT = 63.5 * 0.76 / (A_SPT * 0.30)  # g si elide nel rapporto


def strumento_casuale():
    s = {
        "m_maglio_kg": random.choice([10, 20, 30, 50, 63.5, 73]),
        "h_caduta_m": random.choice([0.2, 0.5, 0.75, 0.76]),
        "A_punta_m2": random.choice([0.001, 0.0015, 0.002, 0.0016, math.pi / 4 * 0.0508 ** 2]),
        "passo_m": random.choice([0.1, 0.2, 0.3]),
        "m_aste_per_m_kg_m": random.choice([None, 3, 6, 8]),
        "lunghezza_aste_m": random.choice([None, 1, 1.5]),
        "m_incudine_guida_kg": random.choice([None, 18, 30]),
    }
    for k in ["m_maglio_kg", "h_caduta_m", "A_punta_m2", "passo_m"]:
        if random.random() < 0.04:
            s[k] = random.choice([None, 0, -1])
    return s


def atteso(s):
    v = [s[k] for k in ["m_maglio_kg", "h_caduta_m", "A_punta_m2", "passo_m"]]
    if any(x is None or x <= 0 for x in v):
        return None
    m, h, a, d = v
    return (m * h / (a * d)) / Q_SPT


def confronta(strumenti, radice_moduli):
    env = dict(os.environ, SOILSITE_RADICE=str(radice_moduli) + "/")
    esito = subprocess.run(["node", str(RADICE / "test/supporto/calcola_beta.mjs")], input=json.dumps(strumenti),
                           capture_output=True, text=True, check=True, env=env)
    differenze = []
    for s, b in zip(strumenti, json.loads(esito.stdout), strict=True):
        a = atteso(s)
        if (a is None) != (b is None) or (a is not None and not math.isclose(a, b, rel_tol=1e-12)):
            differenze.append((s, a, b))
    return differenze


strumenti = [strumento_casuale() for _ in range(5000)]
calcolati = sum(1 for s in strumenti if atteso(s) is not None)
diff = confronta(strumenti, RADICE)
if diff:
    for d in diff[:10]:
        print("differenza:", d)
    print(f"FALLITO: {len(diff)} strumenti diversi")
    sys.exit(1)
print(f"ok verifica_beta.py: 5000 strumenti ({calcolati} con beta) coincidenti")

MUTAZIONI = [
    ("caduta SPT 0,75 m", "moduli/beta.js", "h_m: 0.76,", "h_m: 0.75,"),
    ("avanzamento SPT 0,15 m", "moduli/beta.js", "delta_m: 0.30,", "delta_m: 0.15,"),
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
        mutate = confronta(strumenti, Path(tmp))
    if not mutate:
        print(f"FALLITO: la mutazione «{nome}» non è stata rilevata")
        sys.exit(1)
    print(f"ok mutazione «{nome}» rilevata su {len(mutate)} strumenti")
