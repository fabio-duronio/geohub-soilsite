// Lettura del dettaglio della cella di (N1)60,E (specifica approvata il 10/12/2026, claude/soilsite-v04-vista-bozze-specifica.md):
// «N_SPT,eq 15,1 · N60,E 15,1 · C_N 1,700». Restituisce il valore mostrato per il passaggio richiesto, «—» se assente.
export const PASSI = Object.freeze(["N_SPT,eq", "N60,E", "C_N"]);
export function passo(dettaglio, nome) {
  if (!PASSI.includes(nome)) throw new Error(`passaggio sconosciuto: ${nome}`);
  const parti = String(dettaglio ?? "").split(" · ").map((x) => x.trim());
  const t = parti.find((x) => x.startsWith(nome + " "));
  return t ? t.slice(nome.length + 1) : "—";
}
