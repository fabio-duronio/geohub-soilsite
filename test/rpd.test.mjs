import assert from "node:assert/strict";
import { calcolaRpd, penetrazione } from "../moduli/rpd.js";
const close = (a, b, t = 1e-9) => assert.ok(Math.abs(a - b) <= t * Math.abs(b), `${a} ≠ ${b}`);
// Esempio INTERNO (non della norma): m=63,5 kg, h=0,75 m, A=20 cm², N10=10, m'=30 kg
const e = penetrazione({ N10: 10 }); close(e, 0.01);
const r = calcolaRpd({ m: 63.5, mPrime: 30, h: 0.75, A: 20e-4, e });
close(r.Etheor, 63.5 * 9.81 * 0.75);                 // 467,17 J
close(r.rd, 467.17 / (20e-4 * 0.01), 1e-4);          // ≈ 23,36 MPa
close(r.qd, r.rd * 63.5 / 93.5);
assert.ok(r.qd < r.rd);
close(penetrazione({ N20: 20 }), 0.01);
assert.equal(calcolaRpd({ m: 63.5, mPrime: 30, h: 0.75, A: 20e-4, e: 0 }).ok, false);
assert.equal(calcolaRpd({ m: 63.5, h: 0.75, A: 20e-4, e }).ok, false);
const r0 = calcolaRpd({ m: 63.5, mPrime: 0, h: 0.75, A: 20e-4, e }); close(r0.qd, r0.rd);
console.log("ok", r.rd.toFixed(0), "Pa", r.qd.toFixed(0), "Pa");
