#!/usr/bin/env node
// Genera catalog/index.json a partir de un clon local de gor3a/vehicle-makes-models.
//
// Uso:
//   git clone https://github.com/gor3a/vehicle-makes-models.git /tmp/vmm
//   node scripts/build-catalog-index.mjs /tmp/vmm
//
// El índice solo contiene la lista de marcas, el fichero por marca y recuentos.
// Los datos de motorización NO se copian: la app descarga el fichero de cada marca
// desde el repositorio original, fijado al commit registrado aquí, y lo guarda en
// IndexedDB. Así la versión de los datos es reproducible y la atribución se conserva.
//
// El índice es una derivación de la base de datos y se publica bajo ODbL 1.0,
// igual que el original (cláusula share-alike).

import {readFileSync, readdirSync, statSync, writeFileSync, mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const src = process.argv[2];
if (!src) {
  console.error('Uso: node scripts/build-catalog-index.mjs <ruta-al-clon-de-vehicle-makes-models>');
  process.exit(1);
}
const git = (...args) => execFileSync('git', ['-C', src, ...args], {encoding: 'utf8'}).trim();
const commit = git('rev-parse', 'HEAD');
const commitDate = git('log', '-1', '--format=%cI');
const jsonDir = join(src, 'data', 'json');

const makes = [];
for (const file of readdirSync(jsonDir).filter(f => f.endsWith('.json') && f !== 'all.json').sort()) {
  const doc = JSON.parse(readFileSync(join(jsonDir, file), 'utf8'));
  if (!doc || typeof doc.group !== 'string' || !Array.isArray(doc.makes)) {
    throw new Error(`Formato inesperado en ${file}`);
  }
  for (const make of doc.makes) {
    let generations = 0, engines = 0;
    for (const model of make.models || []) {
      for (const g of model.generations || []) {
        generations++;
        engines += (g.engines || []).length;
      }
    }
    makes.push({
      name: make.name,
      file,
      group: doc.group,
      country: make.country ?? null,
      models: (make.models || []).length,
      generations,
      engines,
      bytes: statSync(join(jsonDir, file)).size,
    });
  }
}
makes.sort((a, b) => a.name.localeCompare(b.name, 'es'));

const index = {
  schema: 'rc-catalog-index/1',
  generatedAt: new Date().toISOString(),
  source: {
    name: 'vehicle-makes-models',
    repository: 'https://github.com/gor3a/vehicle-makes-models',
    commit,
    commitDate,
    upstream: 'https://www.autoevolution.com/cars/',
    license: 'ODbL-1.0',
    licenseUrl: 'https://opendatacommons.org/licenses/odbl/1-0/',
    attribution: 'Datos: vehicle-makes-models (gor3a), ODbL 1.0, compilados de autoevolution.com. Índice derivado por AutoWorkshopRC, también ODbL 1.0.',
    files: [
      `https://raw.githubusercontent.com/gor3a/vehicle-makes-models/${commit}/data/json/{file}`,
      `https://cdn.jsdelivr.net/gh/gor3a/vehicle-makes-models@${commit}/data/json/{file}`,
    ],
  },
  totals: makes.reduce((t, m) => ({
    makes: t.makes + 1, models: t.models + m.models,
    generations: t.generations + m.generations, engines: t.engines + m.engines,
  }), {makes: 0, models: 0, generations: 0, engines: 0}),
  makes,
};

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'catalog', 'index.json');
mkdirSync(dirname(out), {recursive: true});
writeFileSync(out, JSON.stringify(index, null, 1) + '\n');
console.log(`catalog/index.json: ${makes.length} marcas, commit ${commit.slice(0, 7)}`, index.totals);
