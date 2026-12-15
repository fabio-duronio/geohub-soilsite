"""Controllo indipendente di R_pd per lettura (specifica approvata il 02/12/2026).

Ricalcola in Python, senza usare il codice di SoilSite, per ogni riga di 3000 prove casuali:
motivo di non calcolo, Delta, numero di aste, m', e, r_d e q_d (EN ISO 22476-2, Allegato E, E.1 ed E.3),
e li confronta con moduli/rpd.js. Tratto unico (decisione del 03/12/2026): Delta = z meno la profondità della riga
precedente, di qualunque stato; prima riga dal fondo del preforo (o da 0). Poi introduce apposta due errori in copie
temporanee e verifica che il confronto li rilevi: n = ceil(z/L) al posto di floor(z/L) + 1; tratto riportato alla
regola superata «dalla lettura valida precedente» in modello/strati.js (prova che R_pd usa il tratto unico).
Uso (dalla cartella soilsite): python3 test/verifica_rpd.py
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
random.seed(20261202)
G = 9.81
CAMPI = ["m_maglio_kg", "h_caduta_m", "A_punta_m2", "m_aste_per_m_kg_m", "lunghezza_aste_m", "m_incudine_guida_kg"]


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
    passo = random.choice([0.1, 0.2, 0.3, None, 0.1005, 0.2009, 0.2011])
    classe, preset = classe_casuale()
    s = {"m_maglio_kg": random.choice([10, 30, 50, 63.5, 73]), "h_caduta_m": random.choice([0.5, 0.75]),
         "A_punta_m2": random.choice([10e-4, 15e-4, 20e-4, math.pi / 4 * 0.0508 ** 2]),
         "m_aste_per_m_kg_m": random.choice([3, 4.6, 6, 8]), "lunghezza_aste_m": random.choice([0.9, 1, 1.5, 2]),
         "m_incudine_guida_kg": random.choice([5, 18, 30]), "passo_m": passo, "rivestimento_usato": False,
         "classe": classe, "preset": preset}
    if random.random() < 0.1:
        s[random.choice(CAMPI)] = None
    letture, z = [], 0.0
    for _ in range(random.randint(1, 30)):
        if random.random() < 0.85:
            z = round(z + (passo or 0.2), 3)
        else:
            z = round(z + random.choice([0.05, 0.1, 0.15, 0.2005, 0.25, 0.4, 1.0]), 4)
        if letture == [] and random.random() < 0.03:
            z = 0.0
        u = random.random()
        if u < 0.08:
            letture.append({"z_m": z, "N": None, "Nr": None, "stato": "preforo"})
        elif u < 0.13:
            letture.append({"z_m": z, "N": None, "Nr": None, "stato": "rifiuto"})
        elif u < 0.18:
            letture.append({"z_m": z, "N": None, "Nr": None, "stato": "mancante"})
        else:
            letture.append({"z_m": z, "N": random.choice([0, 0, 1, 3, 7, 12, 25, 60]), "Nr": 0, "stato": "valida"})
    return {"versione_schema": 1, "strumento": s, "letture": letture, "strati": [], "falda": {"quota_m": None}}


def atteso(p):
    s, L = p["strumento"], p["letture"]
    passo = passo_calcolo(s)
    prefori = [r["z_m"] for r in L if r["stato"] == "preforo"]
    fondo = max([0.0] + prefori)
    out, prima_valida, z_prec = [], True, None
    for r in L:
        if r["stato"] != "valida":
            out.append([r["stato"], None])
            z_prec = r["z_m"]
            continue
        z = r["z_m"]
        inizio = fondo if z_prec is None else z_prec
        non_definito = prima_valida and fondo > z + 1e-9
        prima_valida, z_prec = False, z
        delta = z - inizio
        if non_definito or delta <= 1e-9:
            out.append(["tratto", None])
            continue
        if r["N"] == 0:
            out.append(["N0", None])
            continue
        if passo is not None and abs(delta - passo) > 0.001 + 1e-9:
            out.append(["passo", None])
            continue
        if any(s[k] is None for k in CAMPI):
            out.append(["dati", None])
            continue
        m, h, A, q, La, mig = (s[k] for k in CAMPI)
        n = math.floor(z / La + 1e-9) + 1
        m1 = q * n * La + mig
        e = (passo if passo is not None else delta) / r["N"]  # v1.0.2 (D2): passo di calcolo entro 1 mm
        rd = (m * G * h) / (A * e)
        out.append(["calcolata", (m / (m + m1)) * rd])
    return out


def confronta(prove, radice_moduli):
    env = dict(os.environ, SOILSITE_RADICE=str(radice_moduli) + "/")
    esito = subprocess.run(["node", str(RADICE / "test/supporto/calcola_rpd.mjs")], input=json.dumps(prove),
                           capture_output=True, text=True, check=True, env=env)
    differenze = []
    for p, ris in zip(prove, json.loads(esito.stdout), strict=True):
        for k, (a, b) in enumerate(zip(atteso(p), ris, strict=True)):
            if a[0] != b[0] or (a[1] is None) != (b[1] is None) or (a[1] is not None and not math.isclose(a[1], b[1], rel_tol=1e-12)):
                differenze.append((k, a, b))
    return differenze


prove = [prova_casuale() for _ in range(3000)]
righe = sum(len(p["letture"]) for p in prove)
calcolate = sum(1 for p in prove for r in atteso(p) if r[0] == "calcolata")
diff = confronta(prove, RADICE)
if diff:
    for d in diff[:10]:
        print("differenza:", d)
    print(f"FALLITO: {len(diff)} righe diverse")
    sys.exit(1)
print(f"ok verifica_rpd.py: 3000 prove, {righe} righe ({calcolate} con R_pd) coincidenti")

# prove di mutazione su copie temporanee: ogni errore introdotto apposta deve essere rilevato
MUTAZIONI = [
    ("n = ceil(z/L)", "moduli/rpd.js", "Math.floor(z / L + 1e-9) + 1", "Math.ceil(z / L)"),
    ("passo di calcolo = dichiarato (D2 tolta)", "modello/classi.js", "return (c && PASSI_CLASSE[c].find((x) => entroTolleranza(x, s.passo_m))) ?? s.passo_m;", "return s.passo_m;"),
    ("e da Δ invece che dal passo entro 1 mm", "moduli/rpd.js", "(passo ?? Delta) / r.N", "Delta / r.N"),
    ("tratto dalla lettura valida precedente", "modello/strati.js",
     "if (num(r.z_m)) zRigaPrec = r.z_m; // riga non valida: il tratto successivo parte da qui", ""),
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
