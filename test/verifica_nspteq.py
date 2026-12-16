"""Controllo indipendente di N_SPT,eq (specifica approvata il 08/12/2026, claude/soilsite-nspteq-specifica.md).

Ricalcola in Python, senza usare il codice di SoilSite, N_SPT,eq = beta * N per 2000 prove casuali
(strumenti con dati mancanti o nulli; letture valide, preforo, rifiuto, mancanti, N vuoto) e lo confronta con moduli/nspteq.js.
Formula: EN ISO 22476-2, Allegato E, eq. E.3, con m' = 0 in entrambe le prove (convenzione C1):
beta = [m g h / (A delta)]_DP / [m g h / (A delta)]_SPT; SPT di riferimento AGI 1977, par. 8.1
(63,5 kg, 0,76 m, diametro esterno 51 mm, avanzamento 0,30 m). Valore solo per letture valide con N inserito
e con tratto unico Delta (regola del 03/12/2026, ricostruita qui in modo indipendente) entro 1 mm dal passo dichiarato
(D6, 09/12/2026). Poi introduce apposta tre errori in copie temporanee e verifica che il confronto li rilevi:
tolleranza sul passo di 1 cm invece di 1 mm; N60 al posto di N_SPT,eq (fattore 0,6 inventato);
controllo del tratto rispetto al passo tolto.
Uso (dalla cartella soilsite): python3 test/verifica_nspteq.py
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
A_SPT = math.pi / 4 * 0.051 ** 2
Q_SPT = 63.5 * 0.76 / (A_SPT * 0.30)  # g si elide nel rapporto
STATI = ["valida"] * 6 + ["preforo", "rifiuto", "mancante"]


# v1.0.2 (audit 5, M4): passo di calcolo ricostruito qui in modo indipendente (EN ISO 22476-2:2005, §5.3, p. 7):
# con classe EN (senza preset AGI 1977) e passo dichiarato entro 1 mm da 0,10 m (tutte) o 0,20 m (DPSH), il passo della classe.
PASSI_CLASSE = {"DPL": [0.1], "DPM": [0.1], "DPH": [0.1], "DPSH-A": [0.1, 0.2], "DPSH-B": [0.1, 0.2]}


def passo_calcolo(s):
    d = s.get("passo_m")
    if not isinstance(d, (int, float)) or isinstance(d, bool):
        return d
    c = s.get("classe")
    if c in PASSI_CLASSE and s.get("preset") != "AGI 1977":
        for x in PASSI_CLASSE[c]:
            if abs(x - d) <= 0.001 + 1e-9:
                return x
    return d


def classe_casuale():
    return random.choice([(None, None), (None, None), ("DPSH-A", None), ("DPSH-B", None), ("DPM", None), ("DPSH-B", "AGI 1977")])


def prova_casuale():
    s = {
        "m_maglio_kg": random.choice([20, 30, 50, 63.5, 73]),
        "h_caduta_m": random.choice([0.2, 0.5, 0.75, 0.76]),
        "A_punta_m2": random.choice([0.001, 0.0015, 0.002, math.pi / 4 * 0.0508 ** 2]),
        "passo_m": random.choice([0.1, 0.2, 0.3, 0.1005, 0.2009, 0.2011]),
        "m_aste_per_m_kg_m": random.choice([None, 6, 8]),
    }
    s["classe"], s["preset"] = classe_casuale()
    for k in ["m_maglio_kg", "h_caduta_m", "A_punta_m2", "passo_m"]:
        if random.random() < 0.03:
            s[k] = random.choice([None, 0, -1])
    letture = []
    z = 0.0
    for i in range(random.randint(0, 12)):
        z = round(z + random.choice([0.1, 0.2, 0.2, 0.2, 0.3]) + random.choice([0, 0, 0, 0.0005, 0.005]), 4)
        stato = random.choice(STATI)
        n = random.choice([None, 0, 1, 3, 7, 12, 25, 50, 99])  # anche su righe non valide: non deve dare valore
        if stato != "valida" and random.random() < 0.5:
            n = None
        letture.append({"z_m": z, "N": n, "Nr": 0, "stato": stato})
    return {"strumento": s, "letture": letture}


def beta(s):
    v = [s.get(k) for k in ["m_maglio_kg", "h_caduta_m", "A_punta_m2", "passo_m"]]
    if any(x is None or x <= 0 for x in v):
        return None
    m, h, a, d = v
    return (m * h / (a * d)) / Q_SPT


def atteso(p):
    """Tratto unico (decisione del 03/12/2026): da z della riga precedente di qualunque stato; prima riga dal fondo
    del preforo (profondita massima delle righe preforo, almeno 0); prima lettura valida sopra il fondo: tratto non definito."""
    s = dict(p["strumento"], passo_m=passo_calcolo(p["strumento"]))
    b = beta(s)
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
        ok = (b is not None and r["N"] is not None and definito and delta > 1e-9
              and abs(delta - s["passo_m"]) <= 0.001 + 1e-9)
        out.append(b * r["N"] if ok else None)
    return out


def confronta(prove, radice_moduli):
    env = dict(os.environ, SOILSITE_RADICE=str(radice_moduli) + "/")
    esito = subprocess.run(["node", str(RADICE / "test/supporto/calcola_nspteq.mjs")], input=json.dumps(prove),
                           capture_output=True, text=True, check=True, env=env)
    differenze = []
    for p, calc in zip(prove, json.loads(esito.stdout), strict=True):
        for a, b in zip(atteso(p), calc, strict=True):
            if (a is None) != (b is None) or (a is not None and not math.isclose(a, b, rel_tol=1e-12, abs_tol=1e-12)):
                differenze.append((p["strumento"], a, b))
    return differenze


prove = [prova_casuale() for _ in range(2000)]
letture = sum(len(p["letture"]) for p in prove)
calcolate = sum(1 for p in prove for x in atteso(p) if x is not None)
diff = confronta(prove, RADICE)
if diff:
    for d in diff[:10]:
        print("differenza:", d)
    print(f"FALLITO: {len(diff)} letture diverse")
    sys.exit(1)
print(f"ok verifica_nspteq.py: 2000 prove, {letture} letture ({calcolate} con N_SPT,eq) coincidenti")

MUTAZIONI = [
    ("tolleranza 1 cm invece di 1 mm", "modello/tolleranze.js", "TOLLERANZA_PASSO_M = 0.001", "TOLLERANZA_PASSO_M = 0.01"),
    ("passo di calcolo = dichiarato (D2 tolta)", "modello/classi.js", "return (c && PASSI_CLASSE[c].find((x) => entroTolleranza(x, s.passo_m))) ?? s.passo_m;", "return s.passo_m;"),
    ("fattore 0,6 inventato", "moduli/nspteq.js", "b.beta * r.N", "b.beta * r.N * 0.6"),
    ("controllo del tratto tolto", "moduli/nspteq.js", "!entroTolleranza(Delta, passo)", "false"),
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
    print(f"ok mutazione «{nome}» rilevata su {len(mutate)} letture")
