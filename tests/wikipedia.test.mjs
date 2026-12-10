// Lector de tablas técnicas de Wikipedia (de) con un extracto real del artículo «VW Golf III».
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const C = createRequire(import.meta.url)('../rc-catalog.js');
let JSDOM;
try { ({JSDOM} = await import('jsdom')); } catch { /* npm install para estas pruebas */ }
const skip = !JSDOM && 'falta jsdom: ejecuta npm install';
const doc = () => new JSDOM(readFileSync(new URL('./fixtures/wikipedia-de-vw-golf-iii.html', import.meta.url), 'utf8')).window.document;
const ix = C.buildMakeIndex(JSON.parse(readFileSync(new URL('./fixtures/volkswagen-subset.json', import.meta.url), 'utf8')), 'Volkswagen');
const golf3 = ix.byLabel.get('Golf · Golf 3 Doors (1991)');
const eng = l => golf3.engines.find(e => e.label === l);

test('lee las tres secciones de motores, con colspan y notas al pie', {skip}, () => {
  const cols = C.parseWikiEngineTables(doc());
  assert.equal(cols.length, 25);
  const abd = cols.find(c => c.codes.includes('ABD'));
  assert.equal(abd.boreStroke, '75,0 mm × 78,7 mm', 'sin el CSS de la nota al pie');
  assert.equal(abd.displacementCc, 1391);
  const vr6 = cols.find(c => c.codes.includes('AAA'));
  assert.deepEqual([vr6.displacementCc, vr6.powerKw, vr6.valvetrain, vr6.fuel], [2792, 128, 'DOHC, Kette', 'gasolina']);
  assert.deepEqual(cols.find(c => c.codesRaw === 'AEX, APQ').codes, ['AEX', 'APQ']);
});

test('asocia los 13 motores del catálogo con sus códigos', {skip}, () => {
  const cols = C.parseWikiEngineTables(doc());
  const codes = l => C.matchWikiEngines(cols, eng(l), golf3).flatMap(c => c.codes);
  assert.deepEqual(codes('1.9L TDI 5MT FWD (90 HP)'), ['1Z', 'AHU', 'ALE']);
  assert.deepEqual(codes('1.9L D 5MT FWD (64 HP)'), ['1Y'], 'la sigla D separa del SDI');
  assert.deepEqual(codes('1.9L SDI 5MT FWD (64 HP)'), ['AEY']);
  assert.deepEqual(codes('2.8L VR6 5MT FWD (174 HP)'), ['AAA']);
  assert.ok(golf3.engines.every(e => codes(e.label).length > 0), 'todos los motores tienen código');
});

test('el año elegido filtra por periodo de fabricación', {skip}, () => {
  const cols = C.parseWikiEngineTables(doc());
  assert.deepEqual(C.matchWikiEngines(cols, eng('1.9L TDI 5MT FWD (90 HP)'), golf3, 1995).flatMap(c => c.codes), ['1Z']);
  assert.deepEqual(C.matchWikiEngines(cols, eng('1.9L TDI 5MT FWD (90 HP)'), golf3, 1997).flatMap(c => c.codes), ['AHU', 'ALE']);
  assert.deepEqual(C.matchWikiEngines(cols, eng('1.9L TDI 5MT FWD (110 HP)'), golf3, 1995), [], 'el AFN empieza en 1996');
});

test('no asocia nada a otra generación ni sin cilindrada/potencia', {skip}, () => {
  const cols = C.parseWikiEngineTables(doc());
  const later = ix.byLabel.get('Golf · Golf 3 Doors (2017)');
  assert.ok(later.engines.every(e => C.matchWikiEngines(cols, e, later).length === 0));
  assert.deepEqual(C.matchWikiEngines(cols, C.manualEngine('1.9 TDI 66 kW'), golf3), []);
});

test('ficha con datos de Wikipedia en español y con su procedencia', {skip}, () => {
  const cols = C.parseWikiEngineTables(doc());
  const e = eng('1.9L TDI 5MT FWD (90 HP)');
  const facts = C.wikiEngineFacts(C.matchWikiEngines(cols, e, golf3));
  const s = C.engineSheet(e, golf3, {extra: {facts, lang: 'de', title: 'VW Golf III', url: 'https://de.wikipedia.org/wiki/VW_Golf_III'}});
  const row = k => s.rows.find(r => r.k === k)?.v;
  assert.match(row('Código de motor'), /^1Z \(11\/1993–06\/1996\) · AHU \(07\/1996–12\/1997\) · ALE .* según Wikipedia; confirmar en el motor$/);
  assert.match(row('Válvulas'), /^8 \(2 por cilindro\)/);
  assert.match(row('Distribución'), /^OHC, correa dentada/);
  assert.match(row('Alimentación'), /^inyección directa/);
  assert.match(row('Sobrealimentación'), /^turbocompresor, intercooler/);
  assert.equal(row('Diámetro × carrera'), '79,5 mm × 95,5 mm · Wikipedia (de)');
  assert.match(s.sources[0], /Wikipedia \(de\): «VW Golf III», CC BY-SA 4\.0/);
  assert.equal(s.wikiUrl, 'https://de.wikipedia.org/wiki/VW_Golf_III');
});

test('un motor escrito por el usuario no se completa con cifras de su texto', () => {
  const s = C.engineSheet(C.manualEngine('2.0L · 1984 cm³ · 116 CV / 85 kW · gasolina'), null, {});
  assert.equal(s.rows.find(r => r.k === 'Potencia').v, 'no consta en la fuente');
});

test('nombre de modelo para Wikipedia en alemán', () => {
  assert.equal(C.wikiModelName('3 Series'), '3er');
  assert.equal(C.wikiModelName('C-Class'), 'C-Klasse');
  assert.equal(C.wikiModelName('Golf GTI / GTD / GTE'), 'Golf GTI');
});
