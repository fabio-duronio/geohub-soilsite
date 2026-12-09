"""Controllo indipendente di N60,E (specifica approvata il 09/12/2026, claude/soilsite-n60e-specifica.md).

Ricalcola in Python, senza usare il codice di SoilSite, N60,E = N_SPT,eq * E_R / 60 per 3000 prove casuali e lo confronta
con moduli/n60e.js. Fonte: Skempton (1986), Geotechnique 36(3), p. 430, eq. (8); 0 < E_R <= 100 da eq. (6)-(7), p. 426.
N_SPT,eq = beta * N ricostruito qui in modo indipendente (EN ISO 22476-2, Allegato E, eq. E.3, m' = 0 in entrambe le prove;
SPT di riferimento AGI 1977, par. 8.1; tratto unico del 03/12/2026; D6: |Delta - passo| <= 1 mm).
Valore solo con E_R numerico in (0; 100], origine «misurato» o «dichiarato» e motivazione non vuota, e con N_SPT,eq
calcolato; altrimenti nessun valore e un motivo, mai 0 inventato.
Poi introduce apposta tre errori in copie temporanee e verifica che il confronto li rilevi:
divisore 100 al posto di 60; limite E_R <= 100 tolto; motivo ereditato perso (valore con N_SPT,eq vuoto).
Uso (dalla cartella soilsite): python3 test/verifica_n60e.py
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
ER_CASI = [None, 0, -5, 1e-9, 0.5, 45, 55, 60, 65, 78, 83, 100, 100.0001, 101, 150, "NaN", "60"]
ORIGINI = ["misurato", "dichiarato", "misurato", "dichiarato", None, "", "stimato"]
MOTIVAZIONI = ["certificato di taratura", "dichiarazione dell'esecutore", "", "   ", None, 5]


def prova_casuale():
    s = {
        "m_maglio_kg": random.choice([20, 30, 50, 63.5, 73]),
        "h_caduta_m": random.choice([0.2, 0.5, 0.75, 0.76]),
        "A_punta_m2": random.choice([0.001, 0.0015, 0.002, math.pi / 4 * 0.0508 ** 2]),
        "passo_m": random.choice([0.1, 0.2, 0.3]),
    }
    for k in ["m_maglio_kg", "passo_m"]:
        if random.random() < 0.03:
            s[k] = random.choice([None, 0, -1])
    s["E_R_percento"] = random.choice(ER_CASI) if random.random() < 0.4 else round(random.uniform(0.01, 100), 3)
    s["E_R_origine"] = random.choice(ORIGINI)
    s["E_R_motivazione"] = random.choice(MOTIVAZIONI)
    if random.random() < 0.03:
        for k in ["E_R_percento", "E_R_origine", "E_R_motivazione"]:
            del s[k]  # file della v0.2
    letture, z = [], 0.0
    for _ in range(random.randint(0, 12)):
        z = round(z + random.choice([0.1, 0.2, 0.2, 0.2, 0.3]) + random.choice([0, 0, 0, 0.0005, 0.005]), 4)
        stato = random.choice(STATI)
        n = random.choice([None, 0, 1, 3, 7, 12, 25, 50, 99])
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


def nspt_atteso(p):
    b = beta(p["strumento"])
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
              and abs(delta - p["strumento"]["passo_m"]) <= 0.001 + 1e-9)
        out.append(b * r["N"] if ok else None)
    return out


def er_valido(s):
    e = s.get("E_R_percento")
    if not isinstance(e, (int, float)) or isinstance(e, bool) or not math.isfinite(e) or e <= 0 or e > 100:
        return None
    m = s.get("E_R_motivazione")
    if s.get("E_R_origine") not in ("misurato", "dichiarato") or not isinstance(m, str) or not m.strip():
        return None
    return e


def atteso(p):
    e = er_valido(p["strumento"])
    return [[None, True] if e is None or n is None else [n * e / 60, False] for n in nspt_atteso(p)]


def confronta(prove, radice_moduli):
    env = dict(os.environ, SOILSITE_RADICE=str(radice_moduli) + "/")
    esito = subprocess.run(["node", str(RADICE / "test/supporto/calcola_n60e.mjs")], input=json.dumps(prove),
                           capture_output=True, text=True, check=True, env=env)
    calc = json.loads(esito.stdout)
    differenze = []
    for p, c in zip(prove, calc, strict=True):
        for a, b in zip(atteso(p), c, strict=True):
            uguale = (a[0] is None) == (b[0] is None) and (
                a[0] is None or math.isclose(a[0], b[0], rel_tol=1e-12, abs_tol=1e-12))
            if not uguale or a[1] != b[1]:
                differenze.append((p["strumento"], a, b))
    return differenze, calc


prove = [prova_casuale() for _ in range(3000)]
diff, calc = confronta(prove, RADICE)
if diff:
    for d in diff[:10]:
        print("differenza (strumento, atteso, calcolato):", d)
    print(f"FALLITO: {len(diff)} letture diverse")
    sys.exit(1)
tutti = [x for righe in calc for x in righe]
assert all(x[0] is not None or x[1] for x in tutti), "valore assente senza motivo"
validi = [(p, x) for p, righe in zip(prove, calc) for x in righe if x[0] is not None]
assert all(er_valido(p["strumento"]) is not None for p, _ in validi), "valore senza E_R valido, origine e motivazione"
print(f"ok verifica_n60e.py: 3000 prove, {len(tutti)} letture ({len(validi)} con N60,E) coincidenti")

MUTAZIONI = [
    ("divisore 100 al posto di 60", "moduli/n60e.js", "x.valore * er.E_R / ER_RIFERIMENTO", "x.valore * er.E_R / 100"),
    ("limite E_R ≤ 100 tolto", "moduli/n60e.js", "e > ER_MAX", "false"),
    ("motivo ereditato perso", "moduli/n60e.js", "if (x.valore === null) return", "if (false) return"),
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
