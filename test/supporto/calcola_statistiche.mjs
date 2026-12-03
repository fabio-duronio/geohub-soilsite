// Supporto al controllo indipendente: legge da stdin un elenco di serie di N e scrive i risultati di SoilSite.
import { calcolaDescrittive } from "../../modello/statistiche.js";
let testo = "";
for await (const parte of process.stdin) testo += parte;
process.stdout.write(JSON.stringify(JSON.parse(testo).map(calcolaDescrittive)));
