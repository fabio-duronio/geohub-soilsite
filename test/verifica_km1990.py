"""Controllo indipendente di phi', c_u ed E' (specifica approvata il 10/12/2026, claude/soilsite-v042-km1990-specifica.md).

Ricalcola in Python, senza usare il codice di SoilSite, per 3000 prove casuali e lo confronta con moduli/km1990.js:
  phi' = atan([N60,E / (12,2 + 20,3 * sigma'v0 / pa)] ** 0,34)   Kulhawy & Mayne (1990), EPRI EL-6800, eq. 4-11, p. 4-14
  c_u  = 0,06 * pa * N60,E                                        eq. 4-59, p. 4-53
  E'   = k * pa * N60,E, k = 5 / 10 / 15 (con fini / pulite NC / pulite OC)   eq. 5-26a-c, pp. 5-17 e 5-18
  pa = 101,3 kPa (p. 1-7).
Avvisi non bloccanti: N = 0; phi' per z < 2 m (p. 4-14) e per strato con limo, argilla o torba (p. 4-13); c_u per strato
riconosciuto senza limo, argilla o torba (p. 4-53); E' per strato riconosciuto senza sabbia (p. 5-17).
Senza valore c'e' sempre un motivo, mai 0 inventato (N60,E assente; sigma'v0 assente per phi'; strato o caso assente per E').
N60,E e sigma'v0 ricostruiti qui in modo indipendente come in test/verifica_dr.py (beta EN ISO 22476-2, Allegato E,
eq. E.3, m' = 0; SPT AGI 1977, par. 8.1; N60,E = N_SPT,eq * E_R / 60, Skempton 1986, eq. 8; tratto unico; D6).
Poi introduce apposta tre errori in copie temporanee e verifica che il confronto li rilevi:
esponente 0,34 -> 0,5; coefficiente 0,06 -> 0,6; k delle sabbie pulite OC 15 -> 10.
Uso (dalla cartella soilsite): python3 test/verifica_km1990.py
"""
import json
import math
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
random.seed(20261211)
GW = 9.81
A_SPT = math.pi / 4 * 0.051 ** 2
Q_SPT = 63.5 * 0.76 / (A_SPT * 0.30)  # g si elide nel rapporto
STATI = ["valida"] * 6 + ["preforo", "rifiuto", "mancante"]
NATURE = ["", "sabbia", "ghiaia sabbiosa", "sabbia limosa", "argilla", "torba", "limo argilloso", "ghiaia", "riporto"]
CASI = [None, "con_fini", "pulite_NC", "pulite_OC"]


def prova_casuale():
    s = {
        "m_maglio_kg": random.choice([30, 50, 63.5, 73]),
        "h_caduta_m": random.choice([0.5, 0.75, 0.76]),
        "A_punta_m2": random.choice([0.0015, 0.002, math.pi / 4 * 0.0508 ** 2]),
        "passo_m": random.choice([0.1, 0.2, 0.3]),
        "E_R_percento": random.choice([None, 45, 60, 72.5, 100, 101]) if random.random() < 0.3
        else round(random.uniform(30, 100), 2),
        "E_R_origine": random.choice(["misurato", "dichiarato", "misurato", None]),
        "E_R_motivazione": random.choice(["certificato", "dichiarazione", "certificato", ""]),
    }
    tagli = sorted(random.sample([round(x * 0.5, 1) for x in range(1, 50)], random.randint(0, 2)))
    limiti = [0.0] + tagli + [40.0]
    strati = []
    for i in range(len(limiti) - 1):
        g = random.choice([15, 17, 18.5, 19, 20, 22])
        strati.append({"id": str(i + 1), "z_da_m": limiti[i], "z_a_m": limiti[i + 1],
                       "natura": random.choice(NATURE), "caso_E": random.choice(CASI),
                       "gamma_kN_m3": g, "gamma_sat_kN_m3": g + random.choice([0, 0.5, 1, 2]), "note": ""})
    falda = {"quota_m": None, "non_rilevata": False, "note": ""}
    k = random.random()
    if k < 0.2:
        falda["non_rilevata"] = True
    elif k < 0.92:
        falda["quota_m"] = random.choice([0, 0.5, 1, 2.3, 5, 10, 20])
    letture, z = [], 0.0
    for _ in range(random.randint(0, 14)):
        salto = random.choice([0, 0, 0, 1, 3, 8])  # righe distanziate per coprire sigma'v0 fino a oltre 300 kPa
        z = round(z + salto + s["passo_m"] + random.choice([0, 0, 0, 0.0005, 0.005]), 4)
        if salto:
            letture.append({"z_m": round(z - s["passo_m"], 4), "N": None, "Nr": None, "stato": "mancante"})
        stato = random.choice(STATI)
        n = random.choice([None, 0, 1, 5, 12, 25, 50]) if stato == "valida" else None
        letture.append({"z_m": z, "N": n, "Nr": 0 if stato == "valida" else None, "stato": stato})
    return {"strumento": s, "strati": strati, "falda": falda, "letture": letture}


def beta(s):
    m, h, a, d = (s[k] for k in ["m_maglio_kg", "h_caduta_m", "A_punta_m2", "passo_m"])
    return (m * h / (a * d)) / Q_SPT


def er_valido(s):
    e = s.get("E_R_percento")
    if not isinstance(e, (int, float)) or not math.isfinite(e) or e <= 0 or e > 100:
        return None
    if s.get("E_R_origine") not in ("misurato", "dichiarato") or not str(s.get("E_R_motivazione") or "").strip():
        return None
    return e


def n60e(p):
    b, e = beta(p["strumento"]), er_valido(p["strumento"])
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
        ok = (e is not None and r["N"] is not None and definito and delta > 1e-9
              and abs(delta - p["strumento"]["passo_m"]) <= 0.001 + 1e-9)
        out.append(b * r["N"] * e / 60 if ok else None)
    return out


def sigma_eff(p, z):
    f = p["falda"]
    if f["quota_m"] is not None:
        zw = f["quota_m"]
    elif f["non_rilevata"]:
        zw = math.inf
    else:
        return None
    if z > p["strati"][-1]["z_a_m"]:
        return None  # oltre l'ultimo strato: tensioni non calcolate
    sv = 0.0
    for s in p["strati"]:
        a, b = s["z_da_m"], min(s["z_a_m"], z)
        if b <= a:
            break
        sopra = min(b, max(a, zw))
        sv += s["gamma_kN_m3"] * (sopra - a) + s["gamma_sat_kN_m3"] * (b - sopra)
    return sv - GW * max(0.0, z - zw)



PA = 101.3
K = {"con_fini": 5, "pulite_NC": 10, "pulite_OC": 15}
AV_N0 = "N = 0: avanzamento senza colpi"
AV_Z = "φ′: z < 2 m, correlazione da non usare a profondità molto basse (Kulhawy & Mayne 1990, p. 4-14)"
AV_PHI_COE = ("φ′: strato con componente coesiva o organica (argilla, limo o torba); l'eq. 4-11 è per terreni granulari "
              "(Kulhawy & Mayne 1990, p. 4-13)")
AV_CU_GRA = "c_u: strato senza limo, argilla o torba; l'eq. 4-59 è per terreni coesivi (Kulhawy & Mayne 1990, p. 4-53)"
AV_E_SAB = "E′: strato senza sabbia; l'eq. 5-26 è per sabbie (Kulhawy & Mayne 1990, p. 5-17)"
PAROLE = {"G": r"ghiai(a|e|os[oaei])", "S": r"sabbi(a|e|os[oaei])", "L": r"lim(o|i|os[oaei])",
          "A": r"argill(a|e|os[oaei])", "T": r"torb(a|e|os[oaei])", "B": r"blocc(o|hi)"}


def componenti(natura):
    parole = re.split("[^a-z]+", natura.lower())
    return {k for k, rx in PAROLE.items() if any(re.fullmatch(rx, w) for w in parole)}


def strato_di(p):
    """Per lettura: strato che contiene tutto il tratto [z riga precedente (o fondo preforo); z], solo letture valide."""
    prefori = [r["z_m"] for r in p["letture"] if r["stato"] == "preforo"]
    out, prec = [], None
    for r in p["letture"]:
        a = max([0.0] + prefori) if prec is None else prec
        b, prec = r["z_m"], r["z_m"]
        s = next((s for s in p["strati"] if s["z_da_m"] <= a + 1e-9 and b <= s["z_a_m"] + 1e-9), None)
        ok = r["stato"] == "valida" and b > a + 1e-9
        out.append(s if ok else None)
    return out


def atteso(p):
    """Per lettura: tre terne (valore | None, insieme degli avvisi, motivo presente) per phi', c_u, E'."""
    out = []
    for r, n, st in zip(p["letture"], n60e(p), strato_di(p)):
        if n is None:
            out.append([(None, set(), True)] * 3)
            continue
        if r["N"] == 0:  # v1.0.2 (audit 4, D1): N = 0 → «—» con motivo per phi', c_u, E'
            out.append([(None, set(), True)] * 3)
            continue
        comp = componenti(st["natura"]) if st else set()
        n0 = set()
        s = sigma_eff(p, r["z_m"])
        if s is None:
            phi = (None, set(), True)
        else:
            phi = (math.degrees(math.atan((n / (12.2 + 20.3 * s / PA)) ** 0.34)),
                   n0 | ({AV_Z} if r["z_m"] < 2 else set()) | ({AV_PHI_COE} if comp & {"L", "A", "T"} else set()), False)
        cu = (0.06 * PA * n, n0 | ({AV_CU_GRA} if comp and not comp & {"L", "A", "T"} else set()), False)
        if st is None or st.get("caso_E") is None:
            e = (None, set(), True)
        else:
            e = (K[st["caso_E"]] * PA * n / 1000, n0 | ({AV_E_SAB} if comp and "S" not in comp else set()), False)
        out.append([phi, cu, e])
    return out


ORDINE = [AV_Z, AV_PHI_COE, AV_CU_GRA, AV_E_SAB]


def confronta(prove, radice_moduli):
    env = dict(os.environ, SOILSITE_RADICE=str(radice_moduli) + "/")
    esito = subprocess.run(["node", str(RADICE / "test/supporto/calcola_km1990.mjs")], input=json.dumps(prove),
                           capture_output=True, text=True, check=True, env=env)
    calc = json.loads(esito.stdout)
    differenze = []
    for p, c in zip(prove, calc, strict=True):
        for att, got in zip(atteso(p), c, strict=True):
            for (va, aa, ma), (vg, ag, mg) in zip(att, got, strict=True):
                uguale = (va is None) == (vg is None) and bool(ma) == bool(mg)
                if uguale and va is not None:
                    uguale = math.isclose(va, vg, rel_tol=1e-12, abs_tol=1e-12)
                    attesi = " · ".join(x for x in ORDINE if x in aa) or None
                    uguale = uguale and ag == attesi
                elif uguale:
                    uguale = ag is None
                if not uguale:
                    differenze.append(((va, sorted(aa), ma), (vg, ag, mg)))
    return differenze, calc


prove = [prova_casuale() for _ in range(3000)]
diff, calc = confronta(prove, RADICE)
if diff:
    for d in diff[:10]:
        print("differenza (atteso, calcolato):", d)
    print(f"FALLITO: {len(diff)} valori diversi")
    sys.exit(1)
tutti = [x for righe in calc for x in righe]
assert all(v[0] is not None or v[2] for x in tutti for v in x), "valore assente senza motivo"
conta = [sum(1 for x in tutti if x[k][0] is not None) for k in range(3)]
avv = {a: sum(1 for x in tutti for v in x if v[1] and a in v[1].split(" · ")) for a in ORDINE}
senza_caso = sum(1 for x in tutti if x[1][0] is not None and x[2][0] is None)
assert all(conta) and all(avv.values()) and senza_caso, (conta, avv, senza_caso)
print(f"ok verifica_km1990.py: 3000 prove, {len(tutti)} letture (φ′ {conta[0]}, c_u {conta[1]}, E′ {conta[2]}; "
      f"E′ senza strato o caso {senza_caso}; avvisi " + ", ".join(str(v) for v in avv.values()) + ") coincidenti")

MUTAZIONI = [
    ("esponente 0,34 → 0,5", "moduli/km1990.js", "** 0.34", "** 0.5"),
    ("coefficiente 0,06 → 0,6", "moduli/km1990.js", "0.06 * PA_KM", "0.6 * PA_KM"),
    ("k OC 15 → 10", "moduli/km1990.js", "pulite_OC: 15", "pulite_OC: 10"),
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
    print(f"ok mutazione «{nome}» rilevata su {len(mutate)} valori")
