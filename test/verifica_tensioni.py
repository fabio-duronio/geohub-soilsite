"""Controllo indipendente delle tensioni verticali per lettura (specifica approvata il 08/12/2026).

Ricalcola in Python, senza usare il codice di SoilSite, sigma_v0, u0 e sigma'_v0 per ogni riga di 3000 prove casuali
(strati con lacune e pesi di volume mancanti, falda dichiarata, non dichiarata o non rilevata) e li confronta con
moduli/tensioni.js. Fonte: AGI 1977, sigma' = sigma - u (p. 93), h = u/gamma_w + z (p. 95); gamma_w = 9,81 kN/m3.
Poi introduce apposta due errori in copie temporanee e verifica che il confronto li rilevi: gamma al posto di
gamma_sat sotto falda; gamma_w = 10 kN/m3.
Uso (dalla cartella soilsite): python3 test/verifica_tensioni.py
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
GW = 9.81


def prova_casuale():
    strati, z = [], 0.0
    if random.random() < 0.05:
        z = 0.3  # lacuna in superficie
    for k in range(random.randint(0, 5)):
        spess = random.choice([0.4, 0.8, 1.0, 1.5, 2.3, 3.0])
        g = random.choice([16.0, 17.5, 18.0, 19.0, 20.0])
        gs = g + random.choice([0.0, 0.5, 1.0, 2.0])
        if random.random() < 0.05:
            g = None
        if random.random() < 0.05:
            gs = None
        strati.append({"id": str(k + 1), "z_da_m": round(z, 3), "z_a_m": round(z + spess, 3), "natura": "",
                       "gamma_kN_m3": g, "gamma_sat_kN_m3": gs, "note": ""})
        z += spess + (random.choice([0.2, 0.5]) if random.random() < 0.05 else 0.0)
    if strati:
        random.shuffle(strati)  # l'ordine nel file non conta
    u = random.random()
    falda = {"quota_m": None, "non_rilevata": False, "note": ""}
    if u < 0.7:
        falda["quota_m"] = random.choice([0.0, 0.5, 1.0, 1.5, 2.0, 2.7, 4.0, 12.0])
    elif u < 0.85:
        falda["non_rilevata"] = True
    letture, zl = [], 0.0
    for _ in range(random.randint(1, 40)):
        zl = round(zl + random.choice([0.1, 0.2, 0.3]), 3)
        letture.append({"z_m": zl, "N": 5, "Nr": 0, "stato": "valida"})
    return {"versione_schema": 1, "strumento": {}, "letture": letture, "strati": strati, "falda": falda}


def atteso_z(p, z):
    st = sorted(p["strati"], key=lambda s: s["z_da_m"])
    f = p["falda"]
    zw = f["quota_m"] if f["quota_m"] is not None else (math.inf if f.get("non_rilevata") else None)
    for s in st:
        g, gs = s["gamma_kN_m3"], s["gamma_sat_kN_m3"]
        if gs is not None and (gs <= GW or (g is not None and gs < g)):
            return None
    if not st:
        return None
    sv, cima = 0.0, 0.0
    for s in st:
        if cima >= z - 1e-9:
            break
        if s["z_da_m"] > cima + 1e-9:
            return None  # lacuna
        a, b = cima, min(s["z_a_m"], z)
        sopra = b if zw is None else min(b, max(a, zw))
        if sopra > a + 1e-12:
            if s["gamma_kN_m3"] is None:
                return None
            sv += s["gamma_kN_m3"] * (sopra - a)
        if b > sopra + 1e-12:
            if s["gamma_sat_kN_m3"] is None:
                return None
            sv += s["gamma_sat_kN_m3"] * (b - sopra)
        cima = s["z_a_m"]
    if cima < z - 1e-9:
        return None  # oltre l'ultimo strato
    if zw is None:
        return [sv, None, None]
    u = GW * max(0.0, z - zw)
    return [sv, u, sv - u]


def confronta(prove, radice_moduli):
    env = dict(os.environ, SOILSITE_RADICE=str(radice_moduli) + "/")
    esito = subprocess.run(["node", str(RADICE / "test/supporto/calcola_tensioni.mjs")], input=json.dumps(prove),
                           capture_output=True, text=True, check=True, env=env)
    differenze = []
    for p, ris in zip(prove, json.loads(esito.stdout), strict=True):
        for r, b in zip(p["letture"], ris, strict=True):
            a = atteso_z(p, r["z_m"]) or [None, None, None]
            for x, y in zip(a, b, strict=True):
                if (x is None) != (y is None) or (x is not None and not math.isclose(x, y, rel_tol=1e-9, abs_tol=1e-9)):
                    differenze.append((r["z_m"], a, b))
                    break
    return differenze


prove = [prova_casuale() for _ in range(3000)]
righe = sum(len(p["letture"]) for p in prove)
calcolate = sum(1 for p in prove for r in p["letture"] if (atteso_z(p, r["z_m"]) or [None])[0] is not None)
diff = confronta(prove, RADICE)
if diff:
    for d in diff[:10]:
        print("differenza:", d)
    print(f"FALLITO: {len(diff)} righe diverse")
    sys.exit(1)
print(f"ok verifica_tensioni.py: 3000 prove, {righe} righe ({calcolate} con sigma_v0) coincidenti")

MUTAZIONI = [
    ("γ al posto di γsat sotto falda", "moduli/tensioni.js", "const gSotto = s.gamma_sat_kN_m3;", "const gSotto = s.gamma_kN_m3;"),
    ("γw = 10 kN/m³", "moduli/tensioni.js", "export const GAMMA_W = 9.81;", "export const GAMMA_W = 10;"),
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
        mutate = confronta(prove, Path(tmp))
    if not mutate:
        print(f"FALLITO: la mutazione «{nome}» non è stata rilevata")
        sys.exit(1)
    print(f"ok mutazione «{nome}» rilevata su {len(mutate)} righe")
