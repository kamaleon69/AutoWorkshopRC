#!/usr/bin/env node
// Copia a public/ los ficheros que sirve la web (GitHub Pages sirve la raíz; el Worker, public/).
// Uso: node scripts/sync-public.mjs   ·   node scripts/sync-public.mjs --check (falla si difieren)
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

export const SYNCED = ['index.html', 'rc-catalog.js', 'catalog/index.json'];
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');
let bad = 0;
for (const f of SYNCED) {
  const src = readFileSync(join(root, f));
  const dst = join(root, 'public', f);
  if (check) {
    if (!existsSync(dst) || !readFileSync(dst).equals(src)) { console.error(`Desincronizado: public/${f}`); bad++; }
  } else {
    mkdirSync(dirname(dst), {recursive: true});
    writeFileSync(dst, src);
  }
}
if (bad) process.exit(1);
console.log(check ? 'public/ sincronizado' : `Copiados ${SYNCED.length} ficheros a public/`);
