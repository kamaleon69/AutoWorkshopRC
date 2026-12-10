// Pruebas de rc-catalog.js con fixtures extraídos sin modificar del dataset
// vehicle-makes-models @ ad1d976 (ODbL 1.0). Ejecutar: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const C = require('../rc-catalog.js');
const fx = name => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));
const vw = C.buildMakeIndex(fx('volkswagen-subset.json'), 'Volkswagen');
const golf3 = vw.byLabel.get('Golf · Golf 3 Doors (1991)');

test('índice: valida estructura y conserva todas las generaciones', () => {
  assert.throws(() => C.buildMakeIndex({}, 'X'), /makes/);
  assert.throws(() => C.buildMakeIndex({makes: [{name: 'A', models: []}, {name: 'B', models: []}]}, 'C'), /no está/);
  assert.ok(golf3, 'existe la generación Golf 3 Doors (1991)');
  assert.equal(golf3.yearStart, 1991);
  assert.equal(golf3.yearEnd, 1997);
  assert.equal(golf3.engines.length, 13);
});

test('generaciones homónimas no se fusionan', () => {
  const gti = vw.generations.filter(g => g.model === 'Golf GTI / GTD / GTE' && g.yearStart === 2024);
  assert.equal(gti.length, 3);
  assert.equal(new Set(gti.map(g => g.label)).size, 3);
  assert.ok(gti.every(g => /variante \d\/3/.test(g.label)));
  assert.ok(gti.every(g => /CV/.test(g.detail)), 'el detalle distingue por potencia');
});

test('normalización: acentos, mayúsculas, romanos, Mk y Mark', () => {
  assert.equal(C.norm('Citroën  C4 '), 'citroen c4');
  assert.deepEqual(C.searchTokens('Golf III'), ['golf', 'g3']);
  assert.deepEqual(C.searchTokens('golf mk3'), ['golf', 'g3']);
  assert.deepEqual(C.searchTokens('Golf Mark 3'), ['golf', 'g3']);
  assert.deepEqual(C.searchTokens('Clio V'), ['clio', 'v'], 'una V suelta no se convierte');
  assert.equal(C.brandKey('Mercedes'), C.brandKey('Mercedes-Benz'));
  assert.equal(C.brandKey('ŠKODA'), 'skoda');
});

test('búsqueda: "golf 3" no se confunde con la 3.ª generación', () => {
  const r = C.searchGenerations(vw, 'golf iii');
  assert.ok(r.note && /Mk3/.test(r.note), 'avisa de que el catálogo no usa Mk3');
  assert.ok(!r.some(g => g.label === 'Golf · Golf 3 Doors (2017)' && r.indexOf(g) === 0 && !r.note));
  const byYear = C.searchGenerations(vw, 'golf 1993');
  assert.ok(byYear.some(g => g === golf3));
  assert.ok(!byYear.some(g => g.yearStart === 2017));
});

test('búsqueda: Mk literal del dataset sí coincide (Austin-Healey)', () => {
  const au = C.buildMakeIndex(fx('austin-healey-subset.json'), 'Austin');
  const r = C.searchGenerations(au, 'healey mk3');
  assert.ok(r.length > 0 && r.note == null);
  assert.ok(r.every(g => /MK ?(III|3)\b|MKIII/i.test(g.name)), r.map(g => g.name).join());
});

test('año opcional: no filtra motores y limita años a la generación', () => {
  assert.deepEqual(C.yearOptions(golf3, 2026), ['1997', '1996', '1995', '1994', '1993', '1992', '1991']);
  assert.equal(C.engineOptions(golf3).length, 13);
  assert.equal(C.generationCoversYear(golf3, 1990), false);
  assert.equal(C.generationCoversYear(golf3, null), true);
  const open = vw.generations.find(g => g.yearEnd == null && g.yearStart != null);
  assert.equal(C.yearOptions(open, 2026)[0], '2026');
});

test('generaciones sin años ni motores (Tatra)', () => {
  const t = C.buildMakeIndex(fx('tatra.json'), 'Tatra');
  const g = t.generations[0];
  assert.equal(g.yearStart, null);
  assert.equal(C.generationCoversYear(g, 1950), null, 'desconocido, no falso');
  const undated = t.generations.filter(x => x.yearStart == null && x.yearEnd == null);
  const found = C.searchGenerations(t, '', {year: 1950});
  assert.ok(undated.length > 0 && undated.every(x => found.includes(x)), 'las generaciones sin años no se excluyen por año');
  assert.match(g.detail, /años no constan/);
  assert.match(g.detail, /sin motores en la fuente/);
  assert.deepEqual(C.engineOptions(g), []);
});

test('motores con la misma etiqueta se conservan y se distinguen', () => {
  const al = C.buildMakeIndex(fx('alfa-subset.json'), 'Alfa Romeo');
  const opts = C.engineOptions(al.generations[0]);
  assert.equal(opts.length, al.generations[0].engines.length);
  assert.equal(new Set(opts.map(o => o.label)).size, opts.length, 'todas las etiquetas son únicas');
  assert.equal(opts.filter(o => o.engine.label === '2.5L V6 4AT FWD (190 HP)').length, 2);
});

test('motores con igual cilindrada y potencia no se eliminan (Golf 1.9 diésel 64 CV: D y SDI)', () => {
  const opts = C.engineOptions(golf3).filter(o => /1896 cm³ · 64 CV/.test(o.label));
  assert.equal(opts.length, 2);
});

test('unidades: CV desde kW originales, hp mecánico nunca convertido sin kW', () => {
  const tdi90 = golf3.engines.find(e => e.label === '1.9L TDI 5MT FWD (90 HP)');
  const p = C.powerInfo(tdi90);
  assert.equal(p.kw, 66);
  assert.equal(Math.round(p.cv), 90);
  assert.equal(p.unitKnown, true);
  // Registro incoherente en la fuente: la etiqueta dice "100 HP", powerHp y specs dicen 101 HP,
  // y 74 kW son 99,2 hp mecánicos o 100,6 CV. Se usan los kW: 101 CV calculados.
  const e16 = golf3.engines.find(e => e.label === '1.6L 5MT FWD (100 HP)');
  const p16 = C.powerInfo(e16);
  assert.equal(e16.powerHp, 101);
  assert.equal(p16.hpSource, 101);
  assert.equal(p16.kw, 74);
  assert.equal(Math.round(p16.cv), 101);
  assert.ok(Math.abs(p16.kw * C.KW_TO_CV - p16.cv) < 1e-9);
  // Sin specs ni kW: la cifra se muestra sin convertir.
  const bare = C.powerInfo({label: '2.0L', powerHp: 150, specs: {}});
  assert.equal(bare.unitKnown, false);
  assert.equal(bare.cv, null);
  assert.match(bare.note, /no se convierte/);
});

test('unidades: kW explícitos en la etiqueta (registros EEA de Aiways)', () => {
  const ai = C.buildMakeIndex(fx('aiways-subset.json'), 'Aiways');
  const e = ai.generations[0].engines.find(x => x.label === '150 kW Electric');
  const p = C.powerInfo(e);
  assert.equal(p.kw, 150);
  assert.equal(Math.round(p.cv), 204);
  assert.deepEqual(C.provenance(e).extra, ['eea']);
});

test('ficha: campos ausentes indicados, par máximo distinto de par de apriete', () => {
  const e = golf3.engines.find(x => x.label === '1.9L TDI 5MT FWD (90 HP)');
  const s = C.engineSheet(e, golf3, {});
  const row = k => s.rows.find(r => r.k.startsWith(k));
  assert.equal(row('Código de motor').v, 'no consta en la fuente');
  assert.equal(row('Válvulas').v, 'no consta en la fuente');
  assert.match(row('Potencia').v, /^90 CV \/ 66 kW/);
  assert.ok(row('Par máximo del motor'));
  assert.ok(!s.rows.some(r => /apriete/i.test(r.k)));
  assert.equal(s.compact, '1.9L TDI · 1896 cm³ · 90 CV / 66 kW · diésel');
  assert.ok(!/código/.test(s.compact), 'no se deduce código de "TDI"');
  assert.match(row('Años').v, /1991–1997/);
  assert.ok(s.specs.length > 10 && s.specs.every(x => x.value));
  const imp = C.engineSheet(e, golf3, {units: 'imperial'});
  assert.match(imp.rows.find(r => r.k.startsWith('Par')).v, /lbf·ft/);
});

test('motor con datos incompletos y entrada manual', () => {
  const s = C.engineSheet({label: '0.4L', fuelType: null, displacementCc: null, cylinders: null, powerHp: null, torqueNm: null, specs: {}}, null, {});
  assert.equal(s.rows.find(r => r.k === 'Potencia').v, 'no consta en la fuente');
  assert.equal(s.compact, '0.4L');
  const m = C.manualEngine('  1.9 TDI AHU ');
  assert.equal(m.label, '1.9 TDI AHU');
  assert.equal(m.userProvided, true);
  const ms = C.engineSheet(m, null, {});
  assert.match(ms.sources[0], /aportado por el usuario/);
  assert.equal(C.engineCode(m), null, 'no extrae "AHU" del texto libre');
  assert.equal(C.manualEngine('   '), null);
});

test('identidad y consultas RC DeepSearch', () => {
  const e = golf3.engines.find(x => x.label === '1.9L TDI 5MT FWD (90 HP)');
  const id = C.vehicleIdentity({brand: 'Volkswagen', generation: golf3, year: 1995, engine: e});
  assert.deepEqual(id.engineCodes, [], 'TDI no es un código de motor');
  assert.equal(id.displacementL, '1.9');
  assert.equal(id.powerKw, 66);
  const qs = C.deepSearchQueries(id, {operation: 'correa de distribución'});
  assert.ok(qs.some(q => q.lang === 'de' && /Reparaturleitfaden/.test(q.q)));
  assert.ok(qs.some(q => q.kind === 'cilindrada' && /1\.9/.test(q.q) && !/1995/.test(q.q)), 'no se imponen todos los campos a la vez');
  assert.ok(!qs.some(q => /3 Doors/.test(q.q)), 'la carrocería no entra en la consulta');
  assert.ok(qs.every(q => /-review/.test(q.web)));
  const withCode = C.vehicleIdentity({brand: 'Volkswagen', generation: golf3, engine: {...e, engineCode: '1Z', userProvided: true}});
  assert.deepEqual(withCode.engineCodes, ['1Z']);
  assert.equal(withCode.engineCodeOrigin, 'usuario');
  assert.ok(C.deepSearchQueries(withCode).some(q => q.kind === 'código' && /1Z/.test(q.q)));
});

test('public/ sincronizado con la raíz (GitHub Pages y Worker sirven lo mismo)', () => {
  for (const f of ['index.html', 'rc-catalog.js', 'rc-files.js', 'rc-repair.js', 'catalog/index.json']) {
    assert.ok(readFileSync(new URL(`../${f}`, import.meta.url)).equals(readFileSync(new URL(`../public/${f}`, import.meta.url))), f);
  }
});

test('índice de marcas: commit fijado y atribución ODbL', () => {
  const idx = JSON.parse(readFileSync(new URL('../catalog/index.json', import.meta.url), 'utf8'));
  assert.equal(idx.schema, 'rc-catalog-index/1');
  assert.match(idx.source.commit, /^[0-9a-f]{40}$/);
  assert.equal(idx.source.license, 'ODbL-1.0');
  assert.ok(idx.source.files.every(u => u.includes(idx.source.commit)));
  assert.equal(idx.makes.length, 216);
  assert.ok(idx.makes.every(m => /^[a-z0-9-]+\.json$/.test(m.file)));
});

test('coincidencia documental: vehículo frente a compatibilidad técnica', () => {
  const id = C.vehicleIdentity({brand: 'Volkswagen', generation: golf3, engine: golf3.engines[0]});
  assert.match(C.documentMatch('Volkswagen Golf workshop manual 1993', id).level, /motor no confirmado/);
  const coded = {...id, engineCodes: ['AAZ']};
  assert.match(C.documentMatch('VW Golf AAZ engine repair', {...coded, brand: 'VW'}).level, /código de motor coincidente/);
  assert.match(C.documentMatch('Audi AAZ engine', coded).level, /vehículo no confirmado/);
});

test('index.html carga rc-catalog.js con la huella de su contenido (evita cachés antiguas)', async () => {
  const {createHash} = await import('node:crypto');
  const hash = createHash('sha256').update(readFileSync(new URL('../rc-catalog.js', import.meta.url))).digest('hex').slice(0, 10);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes(`<script src="rc-catalog.js?v=${hash}"></script>`), 'ejecuta node scripts/sync-public.mjs');
});
