"""Controllo indipendente delle statistiche per strato di SoilSite.

Confronta media, mediana, deviazione standard campionaria (divisore n - 1), minimo e massimo
calcolati da modello/statistiche.js con il modulo `statistics` della libreria standard di Python.
Uso (dalla cartella soilsite): python3 test/verifica_statistiche.py
"""
import json
import math
import random
import statistics
import subprocess
import sys
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
random.seed(20261202)

# serie di N interi: casi limite (n = 0, 1, 2, pari, dispari, valori uguali) e 3000 casi casuali
serie = [[], [7], [3, 6], [5, 1, 9], [4, 1, 10, 7], [2, 2, 2], [0, 0, 1], [100, 3]]
for _ in range(3000):
    n = random.randint(0, 40)
    alto = random.choice([5, 30, 60, 150])
    serie.append([random.randint(0, alto) for _ in range(n)])

esito = subprocess.run(["node", str(RADICE / "test/supporto/calcola_statistiche.mjs")],
                       input=json.dumps(serie), capture_output=True, text=True, check=True)
risultati = json.loads(esito.stdout)


def uguale(a, b):
    if a is None or b is None:
        return a is None and b is None
    return math.isclose(a, b, rel_tol=1e-12, abs_tol=1e-12)


errori = 0
for valori, r in zip(serie, risultati, strict=True):
    n = len(valori)
    atteso = {
        "n": n,
        "media": statistics.fmean(valori) if n else None,
        "mediana": statistics.median(valori) if n else None,
        "s": statistics.stdev(valori) if n >= 2 else None,
        "min": min(valori) if n else None,
        "max": max(valori) if n else None,
    }
    for k, v in atteso.items():
        if not uguale(r[k], v):
            errori += 1
            print(f"differenza su {k} per {valori}: SoilSite {r[k]}, Python {v}")

if errori:
    print(f"FALLITO: {errori} differenze su {len(serie)} serie")
    sys.exit(1)
print(f"ok verifica_statistiche.py: {len(serie)} serie coincidenti")
