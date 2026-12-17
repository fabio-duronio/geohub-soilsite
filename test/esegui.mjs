// Esegue tutta la suite di SoilSite in sequenza e si ferma al primo errore.
// Uso (dalla cartella del repository): node test/esegui.mjs [--senza-browser] [percorso di Chrome]
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const radice = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2), senzaBrowser = args.includes("--senza-browser");
const chrome = args.find((a) => !a.startsWith("--"));
const NODE = ["modello", "data", "rpd", "rpd-letture", "incolla", "strati", "statistiche", "profilo", "vendor", "stampa", "colonna", "tratto", "pubblicazione", "letture", "bozza", "rilascio", "tensioni", "beta", "nspteq", "chiusura-v11", "cptm-sabbie", "sintesi", "cn", "n60e", "intestazioni", "n160e", "bozze", "dr", "km1990", "avvisi", "cptm", "incolla-cptm", "classi", "cu-cptm", "riferimento-v102", "differenze", "csv", "comportamento", "riferimento-v104"];
const PYTHON = ["verifica_statistiche.py", "verifica_rpd.py", "verifica_tensioni.py", "verifica_beta.py", "verifica_nspteq.py", "verifica_cn.py", "verifica_n60e.py", "verifica_n160e.py", "verifica_dr.py", "verifica_km1990.py", "verifica_cptm.py", "verifica_cu_cptm.py", "verifica_cptm_sabbie.py", "verifica_csv.py"];
const BROWSER = ["v10", "data", "importa", "strati", "statistiche", "profilo", "rpd", "stampa", "colonna", "letture", "bozza", "tensioni", "beta", "nspteq", "cn", "n60e", "n160e", "dr", "km1990", "cptm", "classi", "cu-cptm", "csv", "comportamento"];

const passi = [
  ...NODE.map((t) => ["node", [`test/${t}.test.mjs`]]),
  ...PYTHON.map((t) => ["python3", [`test/${t}`]]),
  ...(senzaBrowser ? [] : BROWSER.map((t) => ["node", [`test/browser/${t}.browser.mjs`, radice, ...(chrome ? [chrome] : [])]])),
];
for (const [cmd, a] of passi) {
  const r = spawnSync(cmd, a, { cwd: radice, stdio: "inherit" });
  if (r.status !== 0) { console.error(`FALLITO: ${cmd} ${a[0]}`); process.exit(1); }
}
console.log(`ok suite: ${NODE.length} test in Node, ${PYTHON.length} controlli in Python` + (senzaBrowser ? "" : `, ${BROWSER.length} controlli nel browser`));
