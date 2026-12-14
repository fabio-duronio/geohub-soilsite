"""Controllo indipendente di c_u da CPT a punta meccanica (v0.5.2, specifica claude/soilsite-v052-cu-cptm-specifica.md).

Ricalcola in Python, senza usare il codice di SoilSite, per 2000 prove casuali:
  q_c in kPa (kPa = 1; MPa = 1000; kg/cm2 = 98,0665);
  sigma_v0 = somma di gamma * dz (gamma sopra la falda, gamma_sat sotto; falda non dichiarata o non rilevata: gamma ovunque),
  AGI 1977, pp. 93 e 95;
  c_u = (q_c - sigma_v0) / N_k (Kulhawy & Mayne 1990, EPRI EL-6800, eq. 4-61, p. 4-55) solo per letture valide assegnate a uno
  strato con N_k > 0, origine e motivazione, e con q_c > sigma_v0; con N_k,max > N_k anche c_u con N_k,max;
  statistiche per strato (n, media, mediana, s con n-1, min, max) e c_u dalle mediane di q_c e sigma_v0.
Poi introduce apposta tre errori nel codice (copie temporanee) e verifica che il confronto li rilevi:
sigma'_v0 al posto di sigma_v0; N_k moltiplicato invece che diviso; q_c non convertita dall'unita' dichiarata.
Uso (dalla cartella soilsite): python3 test/verifica_cu_cptm.py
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
random.seed(20261214)
FATTORE = {"kPa": 1.0, "MPa": 1000.0, "kg/cm2": 98.0665}
STATI = ["valida"] * 7 + ["preforo", "rifiuto", "mancante"]
NATURE = ["argilla", "limo argilloso", "sabbia", "torba", ""]


def prova_casuale():
    unita = random.choice(list(FATTORE))
    tagli = sorted(random.sample([round(x * 0.5, 1) for x in range(1, 20)], random.randint(0, 3)))
    limiti = [0.0] + tagli + [10.0]
    strati = []
    for i in range(len(limiti) - 1):
        g = round(random.uniform(15, 20), 2)
        s = {"id": str(i + 1), "z_da_m": limiti[i], "z_a_m": limiti[i + 1], "natura": random.choice(NATURE),
             "gamma_kN_m3": g, "gamma_sat_kN_m3": round(g + random.uniform(0, 2.5), 2), "note": ""}
        caso = random.random()
        if caso < 0.75:
            s["N_k"] = random.choice([9, 12, 14, 15, 17.5, 20])
            if random.random() < 0.4:
                s["N_k_max"] = s["N_k"] + random.choice([0, 2, 4])
            if random.random() < 0.9:
                s["N_k_origine"] = random.choice(["tarato_in_sito", "da_letteratura"])
            s["N_k_motivazione"] = random.choice(["motivo", "  ", "x"])
        strati.append(s)
    letture, z = [], 0.0
    for _ in range(random.randint(0, 25)):
        z = round(z + random.choice([0.2, 0.2, 0.5, 1.0]), 4)
        stato = random.choice(STATI)
        qc = None
        if stato == "valida":
            qc = round(random.uniform(0.0, 4.0) * 1000 / FATTORE[unita], 4)
        letture.append({"z_m": z, "qc": qc, "fs": None, "stato": stato, "assegnazione": None})
    falda = random.choice([{"quota_m": round(random.uniform(0, 6), 2), "non_rilevata": False, "note": ""},
                           {"quota_m": None, "non_rilevata": False, "note": ""},
                           {"quota_m": None, "non_rilevata": True, "note": ""}])
    return {"versione_schema": 2, "tipo_prova": "CPTM", "id": "X", "cantiere": "X", "data_prova": "", "note": "",
            "strumento": {"tipo_punta": "con_manicotto", "passo_nominale_m": None, "unita": unita,
                          "qc_corretta_aste_interne": "non_noto", "Ct": None, "note": ""},
            "letture": letture, "strati": strati, "falda": falda}


def sigma_v0(p, z):
    zw = p["falda"]["quota_m"] if p["falda"]["quota_m"] is not None else math.inf
    tot, ultimo = 0.0, 0.0
    for s in p["strati"]:
        a, b = s["z_da_m"], min(s["z_a_m"], z)
        if a >= z:
            break
        sopra = max(a, min(b, zw))
        tot += s["gamma_kN_m3"] * (sopra - a) + s["gamma_sat_kN_m3"] * (b - sopra)
        ultimo = s["z_a_m"]
    return tot if z <= ultimo + 1e-9 else None


def nk_ok(s):
    return (isinstance(s.get("N_k"), (int, float)) and s["N_k"] > 0 and s.get("N_k_origine") in ("tarato_in_sito", "da_letteratura")
            and isinstance(s.get("N_k_motivazione"), str) and s["N_k_motivazione"].strip() != "")


def attese(p):
    k = FATTORE[p["strumento"]["unita"]]
    righe, per = [], {s["id"]: [] for s in p["strati"]}
    for r in p["letture"]:
        sv = sigma_v0(p, r["z_m"])
        cu = cumax = None
        if r["stato"] == "valida":
            qc = r["qc"] * k
            sopra = [s for s in p["strati"] if s["z_da_m"] < r["z_m"] <= s["z_a_m"]]
            limite = [s for s in p["strati"] if s["z_a_m"] == r["z_m"] and s is not p["strati"][-1]]
            s = sopra[0] if sopra and not limite else None
            if s is not None and nk_ok(s) and sv is not None and qc - sv > 0:
                cu = (qc - sv) / s["N_k"]
                if isinstance(s.get("N_k_max"), (int, float)) and s["N_k_max"] > s["N_k"]:
                    cumax = (qc - sv) / s["N_k_max"]
                per[s["id"]].append((cu, qc, sv))
        righe.append([sv, cu, cumax])
    stat = {}
    for s in p["strati"]:
        v = per[s["id"]]
        if not v:
            stat[s["id"]] = [0, None, None, None, None, None, None]; continue
        c = [x[0] for x in v]
        da_med = (statistics.median([x[1] for x in v]) - statistics.median([x[2] for x in v])) / s["N_k"]
        stat[s["id"]] = [len(c), statistics.fmean(c), statistics.median(c), statistics.stdev(c) if len(c) > 1 else None, min(c), max(c), da_med]
    return {"righe": righe, "stat": stat}


def uguali(a, b):
    if a is None or b is None: return a is None and b is None
    if isinstance(a, (int, float)) and isinstance(b, (int, float)): return math.isclose(a, b, rel_tol=1e-9, abs_tol=1e-9)
    if isinstance(a, list): return len(a) == len(b) and all(uguali(x, y) for x, y in zip(a, b))
    if isinstance(a, dict): return a.keys() == b.keys() and all(uguali(a[k], b[k]) for k in a)
    return a == b


def esegui(radice_moduli, prove):
    env = dict(os.environ, SOILSITE_RADICE=str(radice_moduli))
    r = subprocess.run(["node", str(RADICE / "test/supporto/calcola_cu_cptm.mjs")], input=json.dumps(prove), capture_output=True, text=True, env=env)
    if r.returncode != 0:
        print(r.stderr[-600:]); sys.exit(1)
    return json.loads(r.stdout)


def differenze(radice_moduli, prove):
    return sum(0 if uguali(attese(p), g) else 1 for p, g in zip(prove, esegui(radice_moduli, prove)))


prove = [prova_casuale() for _ in range(2000)]
n_cu = sum(1 for p in prove for r in attese(p)["righe"] if r[1] is not None)
d = differenze(RADICE, prove)
if d:
    print(f"FALLITO: {d} prove su {len(prove)} diverse dal ricalcolo indipendente"); sys.exit(1)
if n_cu < 1000:
    print(f"FALLITO: troppo pochi valori di c_u nel campione ({n_cu})"); sys.exit(1)
print(f"ok: {len(prove)} prove CPTM ({n_cu} valori di c_u) uguali al ricalcolo indipendente")

MUTAZIONI = [
    ("σ′v0 al posto di σv0", "moduli/cu-cptm.js", "calcolaCuCptm(r.qc_kPa, t.sigma_v0, s.N_k)", "calcolaCuCptm(r.qc_kPa, t.sigma_v0_eff ?? t.sigma_v0, s.N_k)"),
    ("N_k moltiplicato invece che diviso", "moduli/cu-cptm.js", "(qc - sv0) / nk", "(qc - sv0) * nk"),
    ("q_c non convertita dall'unità", "modello/cptm.js", "r.qc * k", "r.qc"),
]
for nome, file, vecchio, nuovo in MUTAZIONI:
    sorgente = (RADICE / file).read_text(encoding="utf-8")
    if vecchio not in sorgente:
        print(f"FALLITO: la mutazione «{nome}» non trova «{vecchio}» in {file} (adattare il controllo)"); sys.exit(1)
    with tempfile.TemporaryDirectory() as tmp:
        shutil.copytree(RADICE / "modello", Path(tmp) / "modello")
        shutil.copytree(RADICE / "moduli", Path(tmp) / "moduli")
        (Path(tmp) / file).write_text(sorgente.replace(vecchio, nuovo, 1), encoding="utf-8")
        if differenze(Path(tmp), prove) == 0:
            print(f"FALLITO: l'errore «{nome}» non viene rilevato"); sys.exit(1)
        print(f"ok: errore «{nome}» rilevato")
