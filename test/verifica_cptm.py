"""Controllo indipendente della CPTM (specifica approvata il 12/12/2026, claude/soilsite-v050-cpt-specifica.md).

Ricalcola in Python, senza usare il codice di SoilSite, per 2000 prove casuali:
  q_c, f_s in kPa (kPa = 1; MPa = 1000; kg/cm2 = 98,0665),
  R_f = f_s / q_c * 100 (ASTM D3441, par. 3.1.7, ed. 2005, anteprima) solo con lettura valida, q_c > 0 e f_s presente,
  assegnazione allo strato per quota (limite comune = a cavallo; fondo dell'ultimo strato = ultimo strato),
  statistiche per strato (n, media, mediana, s con n-1, min, max) su q_c, f_s e R_f delle letture valide assegnate;
  la media di R_f e' la media delle righe, non il rapporto delle medie.
Poi introduce apposta tre errori e verifica che il confronto li rilevi (i primi due nel codice, in copie temporanee; il terzo nei dati):
R_f senza x100; f_s/q_c invertito; f_s spostata di una riga.
Uso (dalla cartella soilsite): python3 test/verifica_cptm.py
"""
import json
import math
import os
import random
import shutil
import statistics
import subprocess
import sys
import tempfile
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
random.seed(20261212)
FATTORE = {"kPa": 1.0, "MPa": 1000.0, "kg/cm2": 98.0665}
STATI = ["valida"] * 6 + ["preforo", "rifiuto", "mancante"]


def prova_casuale():
    unita = random.choice(list(FATTORE))
    tagli = sorted(random.sample([round(x * 0.5, 1) for x in range(1, 30)], random.randint(0, 3)))
    limiti = [0.0] + tagli + [15.0]
    strati = [{"id": str(i + 1), "z_da_m": limiti[i], "z_a_m": limiti[i + 1], "natura": "", "gamma_kN_m3": 18,
               "gamma_sat_kN_m3": 19, "note": ""} for i in range(len(limiti) - 1)]
    letture, z = [], 0.0
    for _ in range(random.randint(0, 25)):
        z = round(z + random.choice([0.2, 0.2, 0.5, 1.0]), 4)
        stato = random.choice(STATI)
        qc = fs = None
        if stato == "valida":
            qc = random.choice([0, round(random.uniform(0.1, 30), 3)])
            fs = random.choice([None, 0, round(random.uniform(0.001, 0.5), 4)])
        letture.append({"z_m": z, "qc": qc, "fs": fs, "stato": stato, "assegnazione": None})
    return {"versione_schema": 2, "tipo_prova": "CPTM", "id": "X", "cantiere": "X", "data_prova": "", "note": "",
            "strumento": {"tipo_punta": "con_manicotto", "passo_nominale_m": None, "unita": unita,
                          "qc_corretta_aste_interne": "non_noto", "Ct": None, "note": ""},
            "letture": letture, "strati": strati, "falda": {"quota_m": None, "non_rilevata": False, "note": ""}}


def attese(p):
    k = FATTORE[p["strumento"]["unita"]]
    righe, per_strato = [], {s["id"]: {"qc": [], "fs": [], "rf": []} for s in p["strati"]}
    for r in p["letture"]:
        qc = r["qc"] * k if r["qc"] is not None else None
        fs = r["fs"] * k if r["fs"] is not None else None
        valida = r["stato"] == "valida"
        rf = fs / qc * 100 if valida and qc is not None and qc > 0 and fs is not None else None
        sopra = [s for s in p["strati"] if s["z_da_m"] < r["z_m"] <= s["z_a_m"]]
        limite = [s for s in p["strati"] if s["z_a_m"] == r["z_m"] and s is not p["strati"][-1]]
        if not valida:
            strato, stato_a = None, "non_applicabile"  # preforo, rifiuto, mancante: nessuna assegnazione
        elif limite:
            strato, stato_a = None, "a_cavallo"
        elif sopra or any(s["z_da_m"] == r["z_m"] == 0 for s in p["strati"]):
            strato = (sopra or [p["strati"][0]])[0]["id"]; stato_a = "assegnata"
        else:
            strato, stato_a = None, "non_assegnata"
        righe.append([qc, fs, rf, strato, stato_a])
        if valida and strato is not None:
            if qc is not None: per_strato[strato]["qc"].append(qc)
            if fs is not None: per_strato[strato]["fs"].append(fs)
            if rf is not None: per_strato[strato]["rf"].append(rf)
    stat = {}
    for i, d in per_strato.items():
        stat[i] = {}
        for g, v in d.items():
            if not v: stat[i][g] = [0, None, None, None, None, None]; continue
            s = statistics.stdev(v) if len(v) > 1 else None
            stat[i][g] = [len(v), statistics.fmean(v), statistics.median(v), s, min(v), max(v)]
    return {"righe": righe, "stat": stat}


def uguali(a, b):
    if a is None or b is None: return a is b or (a is None and b is None)
    if isinstance(a, (int, float)) and isinstance(b, (int, float)): return math.isclose(a, b, rel_tol=1e-9, abs_tol=1e-9)
    if isinstance(a, list): return len(a) == len(b) and all(uguali(x, y) for x, y in zip(a, b))
    if isinstance(a, dict): return a.keys() == b.keys() and all(uguali(a[k], b[k]) for k in a)
    return a == b


def esegui(radice_moduli, prove):
    env = dict(os.environ, SOILSITE_RADICE=str(radice_moduli))
    r = subprocess.run(["node", str(RADICE / "test/supporto/calcola_cptm.mjs")], input=json.dumps(prove), capture_output=True, text=True, env=env)
    if r.returncode != 0:
        print(r.stderr[-600:]); sys.exit(1)
    return json.loads(r.stdout)


def differenze(radice_moduli, prove):
    got = esegui(radice_moduli, prove)
    return sum(0 if uguali(attese(p), g) else 1 for p, g in zip(prove, got))


prove = [prova_casuale() for _ in range(2000)]
d = differenze(RADICE, prove)
if d:
    print(f"FALLITO: {d} prove su {len(prove)} diverse dal ricalcolo indipendente"); sys.exit(1)
print(f"ok: {len(prove)} prove CPTM uguali al ricalcolo indipendente")

MUTAZIONI = [
    ("R_f senza x100", "* 100", ""),
    ("f_s/q_c invertito", "fs / qc", "qc / fs"),
]
sorgente = (RADICE / "modello/cptm.js").read_text(encoding="utf-8")
for nome, vecchio, nuovo in MUTAZIONI:
    if vecchio not in sorgente:
        print(f"FALLITO: la mutazione «{nome}» non trova «{vecchio}» in modello/cptm.js (adattare il controllo)"); sys.exit(1)
    with tempfile.TemporaryDirectory() as tmp:
        shutil.copytree(RADICE / "modello", Path(tmp) / "modello")
        shutil.copytree(RADICE / "moduli", Path(tmp) / "moduli")
        f = Path(tmp) / "modello/cptm.js"
        f.write_text(sorgente.replace(vecchio, nuovo, 1), encoding="utf-8")
        if differenze(Path(tmp), prove) == 0:
            print(f"FALLITO: l'errore «{nome}» non viene rilevato"); sys.exit(1)
        print(f"ok: errore «{nome}» rilevato")
# terza mutazione: f_s spostata di una riga (applicata ai dati, non al codice: il modello non deve spostare nulla)
spostate = []
for p in prove:
    q = json.loads(json.dumps(p)); L = q["letture"]
    for i in range(len(L) - 1, 0, -1): L[i]["fs"] = L[i - 1]["fs"]
    spostate.append(q)
if sum(0 if uguali(attese(p), g) else 1 for p, g in zip(prove, esegui(RADICE, spostate))) == 0:
    print("FALLITO: lo spostamento di f_s di una riga non cambia l'esito"); sys.exit(1)
print("ok: spostamento di f_s di una riga rilevato (D3: nessuno spostamento nel modello)")
