#!/usr/bin/env node
// Copia a public/ los ficheros que sirve la web (GitHub Pages sirve la raíz; el Worker, public/).
// Antes de copiar, pone en index.html la huella de rc-catalog.js (rc-catalog.js?v=<hash>) para que
// los navegadores no usen una copia antigua en caché tras una actualización.
// Uso: node scripts/sync-public.mjs   ·   node scripts/sync-public.mjs --check (falla si algo no cuadra)
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

export const SYNCED = ['index.html', 'rc-catalog.js', 'rc-files.js', 'rc-repair.js', 'catalog/index.json',
  'vendor/libarchive/libarchive.js', 'vendor/libarchive/worker-bundle.js', 'vendor/libarchive/libarchive.wasm', 'vendor/libarchive/LICENSE',
  'vendor/rc-crypto.js',
  'vendor/7z/7zz.es6.js', 'vendor/7z/7zz.wasm', 'vendor/7z/License.txt', 'vendor/7z/unRarLicense.txt'];
const VERSIONED = ['rc-catalog.js', 'rc-files.js', 'rc-repair.js'];
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');
const indexPath = join(root, 'index.html');
const html = readFileSync(indexPath, 'utf8');
let versioned = html;
const hashes = {};
for (const f of VERSIONED) {
  const hash = createHash('sha256').update(readFileSync(join(root, f))).digest('hex').slice(0, 10);
  hashes[f] = hash;
  const re = new RegExp(`<script src="${f.replace('.', '\\.')}(?:\\?v=[0-9a-f]+)?"></script>`);
  if (!re.test(versioned)) { console.error(`No se encontró <script src="${f}"> en index.html`); process.exitCode = 1; }
  versioned = versioned.replace(re, `<script src="${f}?v=${hash}"></script>`);
}
const hash = Object.entries(hashes).map(([f, h]) => `${f}?v=${h}`).join(' · ');
let bad = 0;
if (check) {
  if (versioned !== html) { console.error('index.html no lleva la huella actual de rc-catalog.js'); bad++; }
} else writeFileSync(indexPath, versioned);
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
console.log(check ? `public/ sincronizado · ${hash}` : `Copiados ${SYNCED.length} ficheros a public/ · ${hash}`);
