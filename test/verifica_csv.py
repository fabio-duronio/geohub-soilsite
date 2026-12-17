"""Controllo indipendente del CSV per lettura della DP (v1.0.4, scheda approvata il 16/12/2026, voce 4).

Genera 300 prove DP casuali, chiede a modello/csv.js il CSV per lettura e ricalcola in Python, senza usare il codice di
SoilSite, le colonne numeriche: sigma_v0, u0, sigma'v0 (gamma sopra la falda, gamma_sat sotto, gamma_w = 9,81 kN/m3);
R_pd = m/(m + m') * m*g*h/(A*e), e = passo/N, m' = m_aste*n*L + m_incudine, n = floor(z/L) + 1 (EN ISO 22476-2:2005,
Allegato E, eq. E.1 ed E.3); N_SPT,eq = beta*N con beta = Q_DP/Q_SPT, Q = m*h/(A*delta), SPT AGI 1977 (63,5 kg; 0,76 m;
diametro 51 mm; 0,30 m); N60,E = N_SPT,eq*E_R/60 (Skempton 1986, eq. 8); C_N = min((100/sigma'v0)**0,5; 1,7), nessun valore
oltre 300 kPa (Youd, Idriss et al. 2001, eq. 9); (N1)60,E = C_N*N60,E; Dr = sqrt((N1)60,E/60) (Skempton 1986).
Confronta ogni cella con il valore arrotondato ai decimali dell'interfaccia (tolleranza: mezza unita' dell'ultima cifra).
Controlla anche il formato: separatore «;», virgola decimale, prima riga, riga vuota, intestazione, CRLF.
Poi introduce apposta due errori in copie temporanee e verifica che il confronto li rilevi (decimali di R_pd; colonne scambiate).
Uso (dalla cartella del repository): python3 test/verifica_csv.py
"""
import json
import math
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
random.seed(20261216)
G, GW = 9.81, 9.81
A_SPT = math.pi / 4 * 0.051 ** 2
Q_SPT = 63.5 * 0.76 / (A_SPT * 0.30)
DEC = {"σv0 (kPa)": 1, "u0 (kPa)": 1, "σ′v0 (kPa)": 1, "R_pd (MPa)": 2, "N_SPT,eq": 1, "N60,E": 1, "C_N": 3, "(N1)60,E": 1, "Dr (%)": 1,
       "β": 4, "n aste": 0, "m′ (kg)": 1, "e (mm)": 2}

NODE = """
import { csvLetture } from "%s/modello/csv.js";
let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
  const prove = JSON.parse(s); process.stdout.write(JSON.stringify(prove.map((p) => csvLetture(p))));
});
"""


def prova():
    passo = random.choice([0.1, 0.2])
    n = random.randint(5, 60)
    zf = round(n * passo, 6)
    z1 = round(random.uniform(0.3, zf), 1)
    falda = random.choice([None, round(random.uniform(0.0, zf + 1), 2)])
    strati = [
        {"id": "1", "z_da_m": 0, "z_a_m": z1, "natura": "sabbia", "gamma_kN_m3": round(random.uniform(15, 20), 1),
         "gamma_sat_kN_m3": round(random.uniform(20.1, 22), 1), "note": ""},
        {"id": "2", "z_da_m": z1, "z_a_m": round(zf + 1, 6), "natura": "sabbia", "gamma_kN_m3": round(random.uniform(15, 20), 1),
         "gamma_sat_kN_m3": round(random.uniform(20.1, 22), 1), "note": ""},
    ]
    s = {"classe": None, "preset": None, "m_maglio_kg": random.choice([30, 50, 63.5]), "h_caduta_m": random.choice([0.5, 0.75]),
         "A_punta_m2": random.choice([10e-4, 15e-4, 20e-4]), "angolo_punta_deg": 90, "passo_m": passo,
         "m_aste_per_m_kg_m": round(random.uniform(3, 8), 2), "lunghezza_aste_m": random.choice([1, 1.5]),
         "m_incudine_guida_kg": round(random.uniform(5, 30), 1), "E_R_percento": round(random.uniform(40, 95), 1),
         "E_R_origine": "dichiarato", "E_R_motivazione": "caso di prova", "rivestimento_usato": False, "H_rivestimento_m": None, "note": ""}
    letture = [{"z_m": round((i + 1) * passo, 6), "N": random.randint(1, 60), "Nr": 0, "stato": "valida"} for i in range(n)]
    return {"versione_schema": 1, "id": "X", "cantiere": "", "data_prova": "", "note": "", "strumento": s, "strati": strati,
            "falda": {"quota_m": falda, "non_rilevata": False, "note": ""}, "letture": letture, "parametri_scelti": {},
            "impostazioni_statistiche": {"soglia_poco_rappresentative": 5, "soglia_limitato": 10}}


def attesi(p):
    s, out = p["strumento"], []
    zw = p["falda"]["quota_m"]
    beta = (s["m_maglio_kg"] * s["h_caduta_m"] / (s["A_punta_m2"] * s["passo_m"])) / Q_SPT
    for r in p["letture"]:
        z, N = r["z_m"], r["N"]
        sv, t = 0.0, 0.0
        for st in p["strati"]:
            a, b = st["z_da_m"], min(st["z_a_m"], z)
            if b <= a:
                continue
            for x0, x1 in ([(a, b)] if zw is None else [(a, min(b, zw)), (max(a, zw), b)]):
                if x1 > x0:
                    sat = zw is not None and x0 >= zw
                    sv += (st["gamma_sat_kN_m3"] if sat else st["gamma_kN_m3"]) * (x1 - x0)
        u = None if zw is None else GW * max(0.0, z - zw)
        se = None if u is None else sv - u
        n_aste = math.floor(z / s["lunghezza_aste_m"] + 1e-9) + 1
        mp = s["m_aste_per_m_kg_m"] * n_aste * s["lunghezza_aste_m"] + s["m_incudine_guida_kg"]
        m = s["m_maglio_kg"]
        qd = m / (m + mp) * m * G * s["h_caduta_m"] / (s["A_punta_m2"] * s["passo_m"] / N) / 1e6
        ns = beta * N
        n60 = ns * s["E_R_percento"] / 60
        cn = None if se is None or se > 300 else min((100 / se) ** 0.5, 1.7)
        n1 = None if cn is None else cn * n60
        dr = None if n1 is None else 100 * math.sqrt(n1 / 60)
        out.append({"σv0 (kPa)": sv, "u0 (kPa)": u, "σ′v0 (kPa)": se, "R_pd (MPa)": qd, "N_SPT,eq": ns, "N60,E": n60, "C_N": cn,
                    "(N1)60,E": n1, "Dr (%)": dr,
                    "β": beta, "n aste": n_aste, "m′ (kg)": mp, "e (mm)": s["passo_m"] / N * 1000})
    return out


def esegui(radice, prove):
    script = Path(tempfile.mkdtemp()) / "csv.mjs"
    script.write_text(NODE % radice.as_posix(), encoding="utf-8")
    r = subprocess.run(["node", str(script)], input=json.dumps(prove), capture_output=True, text=True, cwd=radice)
    if r.returncode:
        sys.exit("errore node: " + r.stderr)
    return json.loads(r.stdout)


def confronta(prove, testi):
    errori = 0
    for p, t in zip(prove, testi):
        righe = t.split("\r\n")
        if not (righe[0].startswith("GeoHub-SoilSite ") and righe[1] == "" and righe[-1] == ""):
            errori += 1
            continue
        h = next((i for i, r in enumerate(righe) if r.startswith("z (m);")), None)
        if h is None or righe[2] != "Dato;Valore;Unità" or righe[h - 1] != "" or len(righe[h + 1:-1]) != len(p["letture"]):
            errori += 1
            continue
        intest = righe[h].split(";")
        for att, riga in zip(attesi(p), righe[h + 1:-1]):
            c = riga.split(";")
            for k, d in DEC.items():
                v = c[intest.index(k)]
                if att[k] is None:
                    errori += v != ""
                    continue
                if "." in v or v == "":
                    errori += 1
                    continue
                if abs(float(v.replace(",", ".")) - att[k]) > 0.5 * 10 ** -d + 1e-9:
                    errori += 1
    return errori


prove = [prova() for _ in range(300)]
celle = sum(len(p["letture"]) for p in prove) * len(DEC)
e = confronta(prove, esegui(RADICE, prove))
if e:
    sys.exit(f"verifica_csv: {e} differenze su {celle} celle")

# errori introdotti apposta: devono essere rilevati
for nome, vecchio, nuovo in [
    ("decimali di R_pd", 'dec(RP[i].qd / 1e6, 2)', 'dec(RP[i].qd / 1e6, 1)'),
    ("decimali di e", 'dec(RP[i].e * 1000, 2)', 'dec(RP[i].e * 1000, 0)'),
    ("colonne scambiate", "dec(T[i].sigma_v0, 1), dec(T[i].u0, 1)", "dec(T[i].u0, 1), dec(T[i].sigma_v0, 1)"),
]:
    copia = Path(tempfile.mkdtemp()) / "soilsite"
    shutil.copytree(RADICE, copia, ignore=shutil.ignore_patterns(".git", "node_modules"))
    f = copia / "modello/csv.js"
    testo = f.read_text(encoding="utf-8")
    assert vecchio in testo, nome
    f.write_text(testo.replace(vecchio, nuovo), encoding="utf-8")
    if not confronta(prove[:30], esegui(copia, prove[:30])):
        sys.exit(f"verifica_csv: errore introdotto non rilevato ({nome})")
    shutil.rmtree(copia.parent)
    print(f"ok: errore «{nome}» rilevato")
print(f"ok verifica_csv: {len(prove)} prove, {celle} celle")
