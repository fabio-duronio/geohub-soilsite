// Pubblicazione su Pages al tag v* (specifica approvata il 03/12/2026, claude/soilsite-pubblicazione-pages-specifica.md).
// Controlli statici su .github/workflows/pubblica.yml e prova del controllo tag–versione su una cartella temporanea.
import assert from "node:assert/strict";
import { readFileSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, dirname, normalize, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const radice = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const percorso = join(radice, ".github/workflows/pubblica.yml");
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// 1. Il workflow esiste e si attiva solo con il push di tag v*
ok(existsSync(percorso), "esiste .github/workflows/pubblica.yml");
const yml = readFileSync(percorso, "utf8");
const blocco = (chiave) => { const m = yml.match(new RegExp(`^${chiave}:\\n((?:[ #].*\\n|\\n)*)`, "m")); return m ? m[1] : null; };
const on = blocco("on");
ok(on !== null && /^ {2}push:\n {4}tags:\n {6}- "v\*"\n?\s*$/.test(on), "attivazione solo su push di tag v*: " + JSON.stringify(on));
for (const v of ["branches", "pull_request", "workflow_dispatch", "schedule", "release"]) ok(!on.includes(v), `nessuna attivazione «${v}»`);

// 2. Azioni fissate per SHA, con commento di versione: solo quelle approvate
const APPROVATE = {
  "actions/checkout": ["3d3c42e5aac5ba805825da76410c181273ba90b1", "v7.0.1"],
  "actions/setup-node": ["8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce", "v7.2.0"],
  "actions/setup-python": ["6d4fd22b20465ccc0f7354476588e8df7c9ca0e0", "v7.1.0"],
  "actions/configure-pages": ["45bfe0192ca1faeb007ade9deae92b16b8254a0d", "v6.0.0"],
  "actions/upload-pages-artifact": ["fc324d3547104276b827a68afc52ff2a11cc49c9", "v5.0.0"],
  "actions/deploy-pages": ["368f82528645a54fb793d4d04e342629a3f51346", "v5.0.1"],
};
const usi = [...yml.matchAll(/uses:\s*(.+)$/gm)].map((m) => m[1].trim());
ok(usi.length >= 6, "azioni usate: " + usi.length);
for (const u of usi) {
  const m = u.match(/^([\w.-]+\/[\w.-]+)@([0-9a-f]{40}) # (v\d+\.\d+\.\d+)$/);
  ok(m, "azione fissata per SHA con commento di versione: " + u);
  ok(APPROVATE[m[1]] && APPROVATE[m[1]][0] === m[2] && APPROVATE[m[1]][1] === m[3], "azione e SHA approvati: " + u);
}
for (const a of ["actions/deploy-pages", "actions/upload-pages-artifact", "actions/configure-pages"]) ok(usi.some((u) => u.startsWith(a + "@")), "usata " + a);

// Permessi: workflow in sola lettura; pages: write e id-token: write solo nel job «pubblicazione»
ok(/^permissions:\n {2}contents: read\n/m.test(yml), "permessi del workflow: contents: read");
const job = (nome) => { const m = yml.match(new RegExp(`^ {2}${nome}:\\n((?: {4}.*\\n|\\n)*)`, "m")); return m ? m[1] : ""; };
const [verifiche, sito, pubblicazione] = ["verifiche", "sito", "pubblicazione"].map(job);
ok(verifiche && sito && pubblicazione, "job verifiche, sito e pubblicazione");
ok(/needs: verifiche/.test(sito) && /needs: sito/.test(pubblicazione), "ordine: verifiche → sito → pubblicazione");
ok((yml.match(/pages: write/g) ?? []).length === 1 && /pages: write/.test(pubblicazione), "pages: write solo in pubblicazione");
ok((yml.match(/id-token: write/g) ?? []).length === 1 && /id-token: write/.test(pubblicazione), "id-token: write solo in pubblicazione");
ok(/name: github-pages/.test(pubblicazione), "ambiente github-pages");
ok(/npm test/.test(verifiche) && /poppler-utils/.test(verifiche), "suite completa prima della pubblicazione");

// 3. Solo i file dell'app, e tutti quelli che servono a index.html
const elenco = (sito.match(/FILE_APP: (.+)$/m) ?? [])[1]?.trim().split(/\s+/) ?? [];
ok(elenco.length > 0, "elenco FILE_APP nel job sito");
ok(/path: _site/.test(sito) && /cp -r \$FILE_APP _site\//.test(sito), "si pubblica solo _site con FILE_APP");
for (const e of elenco) {
  ok(existsSync(join(radice, e)), "esiste: " + e);
  ok(!/^(test|\.github|node_modules|package\.json|package-lock\.json)(\/|$)/.test(e), "escluso dall'elenco: " + e);
}
const pubblicato = (f) => elenco.some((e) => f === e || f.startsWith(e + "/"));
const visti = new Set(), coda = ["index.html"];
while (coda.length) {
  const f = coda.pop(); if (visti.has(f)) continue; visti.add(f);
  const testo = readFileSync(join(radice, f), "utf8"), rif = [];
  if (f.endsWith(".html")) for (const m of testo.matchAll(/(?:src|href)="([^"#:]+)"/g)) rif.push(m[1]);
  if (f.endsWith(".js")) for (const m of testo.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["'](\.{1,2}\/[^"']+)["']/g)) rif.push(m[1]);
  if (f.endsWith(".css")) for (const m of testo.matchAll(/url\(["']?([^"')#:]+)["']?\)/g)) rif.push(m[1]);
  for (const r of rif) {
    const g = normalize(join(dirname(f), r.split("?")[0])).replace(/\\/g, "/");
    ok(existsSync(join(radice, g)) && statSync(join(radice, g)).isFile(), `riferimento esistente: ${r} (da ${f})`);
    coda.push(g);
  }
}
for (const f of visti) ok(pubblicato(f), "file usato dall'app e pubblicato: " + f);
ok(visti.size >= 15, "file raggiunti da index.html: " + visti.size);

// 4. Controllo tag–versione nel job verifiche, provato su una cartella temporanea
const script = (verifiche.match(/node --input-type=module -e '\n([\s\S]*?)\n\s*'\n/) ?? [])[1];
ok(script && /GITHUB_REF_NAME/.test(script) && /VERSIONE_APP/.test(script) && /CHANGELOG\.md/.test(script), "controllo tag–versione nel job verifiche");
const prova = (tag, changelog) => {
  const d = mkdtempSync(join(tmpdir(), "soilsite-tag-")); mkdirSync(join(d, "modello"));
  writeFileSync(join(d, "modello/stampa.js"), 'export const VERSIONE_APP = "9.9.9";\n');
  if (changelog !== null) writeFileSync(join(d, "CHANGELOG.md"), changelog);
  return spawnSync("node", ["--input-type=module", "-e", script], { cwd: d, env: { ...process.env, GITHUB_REF_NAME: tag } }).status;
};
const CH = "# Changelog\n\n## App 9.9.9 — 2026-12-04\n\nTesto.\n";
ok(prova("v9.9.9", CH) === 0, "tag uguale alla versione e sezione nel CHANGELOG: pubblicazione ammessa");
ok(prova("v9.9.8", CH) !== 0, "tag diverso dalla versione: bloccata");
ok(prova("v9.9.9", "# Changelog\n\n## App 9.9.8 — 2026-12-04\n") !== 0, "sezione della versione assente dal CHANGELOG: bloccata");
ok(prova("v9.9.9", "# Changelog\n\nApp 9.9.9 citata solo nel testo.\n") !== 0, "versione citata fuori da un titolo di sezione: bloccata");
ok(prova("v9.9.9", null) !== 0, "CHANGELOG assente: bloccata");
ok(prova("v9.9.9 (sviluppo)", CH) !== 0 && relative(radice, percorso) === ".github/workflows/pubblica.yml", "tag non valido: bloccata");

console.log(`ok pubblicazione: ${n} controlli, ${visti.size} file raggiunti da index.html, tutti pubblicati`);
