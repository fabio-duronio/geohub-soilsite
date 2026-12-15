"""Controllo indipendente di Dr, phi', M da CPTM e M da DP (v1.0, scheda SoilSite 1.0 del 15/12/2026).

Ricalcola in Python, senza il codice di SoilSite, 3000 casi casuali con le formule di Kulhawy & Mayne (1990), EPRI EL-6800:
q_c,E/pa = 0,47 (q_c,M/pa)^1,19 (Fig. B-5); Dr^2 = (q_c,E/pa)/[305 Q_C OCR^0,18 (s'/pa)^0,5] (eq. 2-21c);
phi' = 17,6 + 11 log[(q_c,E/pa)/(s'/pa)^0,5] (Fig. 4-17); log alfa = 1,09 - 0,0075 Dr (OCR = 1) o 1,78 - 0,0122 Dr (Fig. 5-16);
M = alfa q_c,E (eq. 5-29); M DP = f pa N60,E (eq. 6-13) con f interpolato linearmente sulla curva digitalizzata della Fig. 6-9
tra PI 15 e 65. Tolleranza relativa 1e-9. Uso: python3 test/verifica_cptm_sabbie.py
"""
import json, math, random, subprocess, sys
from pathlib import Path
RADICE = Path(__file__).resolve().parent.parent
random.seed(20261215)
PA = 101.3
CURVA = [(15, 6.75), (17.5, 5.96), (20, 5.5), (22.5, 5.2), (25, 4.97), (27.5, 4.81), (30, 4.68), (35, 4.53), (40, 4.46), (45, 4.39), (55, 4.31), (65, 4.22)]
def f_pi(pi):
    if pi < 15 or pi > 65: return None
    for (x0, y0), (x1, y1) in zip(CURVA, CURVA[1:]):
        if pi <= x1: return y0 + (y1 - y0) * (pi - x0) / (x1 - x0)
casi = [[random.uniform(200, 40000), random.uniform(5, 400), random.choice([1.09, 1.0, 0.91]), random.choice([1, 1, 1.3, 2, 5]),
         random.uniform(5, 80), random.uniform(1, 50)] for _ in range(3000)]
out = json.loads(subprocess.run(["node", str(RADICE / "test/supporto/calcola_cptm_sabbie.mjs")], input=json.dumps(casi), capture_output=True, text=True, check=True).stdout)
def vicino(a, b): return (a is None and b is None) or (a is not None and b is not None and abs(a - b) <= 1e-9 * max(1, abs(b)))
for (qc, s, qC, ocr, pi, n60), r in zip(casi, out):
    e = PA * 0.47 * (qc / PA) ** 1.19
    qn = (e / PA) / math.sqrt(s / PA)
    dr = math.sqrt(qn / (305 * qC * ocr ** 0.18))
    a = 10 ** ((1.09 - 0.0075 * 100 * dr) if ocr == 1 else (1.78 - 0.0122 * 100 * dr))
    f = f_pi(pi)
    atteso = [e, dr, 17.6 + 11 * math.log10(qn), a, a * e / 1000, f, None if f is None else f * PA * n60 / 1000]
    for x, y in zip(r, atteso):
        if not vicino(x, y): sys.exit(f"discordanza: {qc, s, qC, ocr, pi, n60}: {r} ≠ {atteso}")
print(f"ok verifica_cptm_sabbie: {len(casi)} casi")
