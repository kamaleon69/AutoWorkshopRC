// Clasificación de resultados del buscador de manuales con títulos y URLs REALES
// devueltos por Tavily y archive.org el 10-12-2026 desde la web publicada.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const C = createRequire(import.meta.url)('../rc-catalog.js');
const keep = (id, title, url, body = '') => C.classifyDocument({title, url, body}, id);
const arch = s => 'https://archive.org/details/' + s;

const golf = {brand: 'Volkswagen', model: 'Golf', yearRange: [1991, 1997]};
const clio = {brand: 'Renault', model: 'Clio', yearRange: [2006, 2009]};
const bmw = {brand: 'BMW', model: '3 Series', yearRange: [2002, 2005]};
const ibiza = {brand: 'SEAT', model: 'Ibiza', yearRange: [2002, 2006]};
const corolla = {brand: 'Toyota', model: 'Corolla', yearRange: [2002, 2004]};

test('Golf III: descarta otra generación, otro modelo y anuncios', () => {
  assert.match(keep(golf, 'Step by step workshop manual for car repair Volkswagen Golf 1, diesel 1974-1984', 'https://www.vwmanual.ru/en/golf/1_d').reason, /otra generación/);
  assert.match(keep(golf, 'Auto Reparaturanleitungen & Werkstatthandbücher - VW Ve', 'https://www.kfz-verlag.de/vento-1991-1998/c-109.html').reason, /modelo/);
  assert.match(keep(golf, 'manual de taller y guía de tasaciones gt. volks - Compra venta en todocoleccion', 'https://www.todocoleccion.net/catalogos-coches-motos/x449168532').reason, /anuncio/);
  const ok = keep(golf, 'Volkswagen 1995 Volkswagen Golf III GL Repair manual', arch('manualzz-id-1092253'));
  assert.deepEqual([ok.keep, ok.access, ok.scope], [true, 'libre', 'generación']);
});

test('Golf III: tiendas y muros de pago se conservan marcados como de pago', () => {
  assert.equal(keep(golf, '1991 VOLKSWAGEN Golf III 3 Doors OEM Workshop Repair ...', 'https://factorymanuals.net/products/1991-volkswagen-golf-iii-3-doors-oem', 'Item added to your cart').access, 'pago');
  assert.equal(keep(golf, '1995 Volkswagen Golf Mk3 Download Workshop Manual', 'https://www.emanuals.com/1995-volkswagen-golf-mk3-download.html', 'Upgrade to download, save, and use offline').access, 'pago');
  assert.equal(keep(golf, 'Volkswagen Golf Mk3 5-door 1995 Workshop Manual', 'https://manualdetaller.com/en/products/manual-golf-mk3-1995').access, 'pago');
  const free = keep(golf, 'Volkswagen Golf Workshop Manuals – Free Online', 'https://workshop-manuals.com/volkswagen/golf');
  assert.deepEqual([free.access, free.scope], ['libre', 'genérico']);
  assert.ok(free.rank > keep(golf, 'Volkswagen 1995 Volkswagen Golf III GL Repair manual', arch('x')).rank, 'lo genérico va detrás');
});

test('Clio 2006–2009: el Haynes 2001–2005 es la generación anterior', () => {
  assert.match(keep(clio, 'Renault Clio Petrol and Diesel Workshop Manual: 2001 to 2005', arch('isbn_9781844257447')).reason, /2001–2005/);
  assert.equal(keep(clio, 'Renault 2012 Clio User\'s Manual', arch('manualzilla-id-6987275')).keep, false);
});

test('BMW Serie 3 2002–2005: E36 y 2015 fuera; E90 2005–2010 solo parcial', () => {
  assert.equal(keep(bmw, 'BMW E 36 3 Series Repair Manual ( 1992 1998) EN', arch('bmw-e-36-3-series-repair-manual-1992-1998-en')).keep, false);
  assert.equal(keep(bmw, 'Car Repair Manuals: bmw 2015-3_series', arch('car-repair-manuals-bmw-2015-3_series')).keep, false);
  assert.equal(keep(bmw, 'Chilton European service manual : Audi, BMW, Mercedes-Benz, MINI, Saab, Volkswagen, Volvo', arch('chiltoneuropeans0000unse')).keep, false);
  const e90 = keep(bmw, 'BMW 3 Series ( E 90, E 91, E 92, E 93) Repair Manual 2005 2010', arch('bmw-3-series-e-90-repair-manual-2005-2010'));
  assert.deepEqual([e90.keep, e90.scope], [true, 'parcial']);
  assert.equal(keep(bmw, 'BMW 3 Series Repair Manual', arch('manualzilla-id-6010938')).scope, 'genérico');
});

test('Ibiza 2002–2006: intervalos de dos cifras estilo Haynes', () => {
  assert.equal(keep(ibiza, 'Seat Ibiza (02-08)', arch('seatibiza02080000unse')).scope, 'generación');
  assert.equal(keep(ibiza, 'Seat Ibiza & Cordoba petrol and diesel : Oct 1993-1999 (L to V)', arch('seatibizacordoba0000rend')).keep, false);
  assert.equal(keep(ibiza, 'Seat Ibiza (6J) 2008-> Installation Manual for Double DIN kit', arch('manualzilla-id-6875723')).keep, false);
});

test('Corolla 2002–2004: descarta manuales de 1968 a 1997', () => {
  for (const t of ['Toyota Corolla, 1968-1983 shop manual', 'Toyota+ Corolla+ 1984+thru+ 1992+ Repair+ Manual',
    "Chilton's Toyota Corolla 1988-97 repair manual", 'Toyota Corolla and Geo Prizm 1993 thru 1996 Automotive Repair Manual',
    '1983 Toyota Corolla GTS Repair Manual']) assert.equal(keep(corolla, t, arch('x')).keep, false, t);
  assert.equal(keep(corolla, 'Toyota Corolla workshop manual', arch('toyotacorollawork')).scope, 'genérico');
});

test('sin generación seleccionada no se filtra por años', () => {
  assert.equal(keep({brand: 'Volkswagen', model: 'Golf'}, 'Volkswagen Golf 1, diesel 1974-1984 workshop manual', 'https://x.example/golf').keep, true);
});

test('documentKey agrupa el mismo manual de dos espejos', () => {
  assert.equal(C.documentKey('Volkswagen 1995 Volkswagen Golf III GL Repair manual'), C.documentKey('Volkswagen 1995 Volkswagen Golf III GL Repair Manual PDF'));
});

test('cleanExcerpt quita menús, carrito y enlaces', () => {
  const raw = 'Your free trial expires in: days\n[Skip to Content](#c)\nItem added to your cart\n![logo](data:image/svg+xml;base64,AAAA)\n## VW Golf 3 & Vento - 4 cyl Petrol & Diesel (Feb 1992 - Mar 1998) | Haynes Service and Repair Manual\nHaynes Repair Manual covering the [Volkswagen Golf 3](/golf3), Golf estate and Vento with step-by-step procedures.';
  const x = C.cleanExcerpt(raw, golf);
  assert.match(x, /^VW Golf 3 & Vento/);
  assert.ok(!/trial|cart|Skip|data:|\]\(/.test(x), x);
});

test('solo documentos de tu modelo y generación, legibles', () => {
  const own = (t, u, b = '') => C.isOwnModelDocument(C.classifyDocument({title: t, url: u, body: b}, golf), golf);
  assert.equal(own('Volkswagen 1995 Volkswagen Golf III GL Repair manual', arch('manualzz-id-1092253')), true);
  assert.equal(own('Volkswagen Golf Workshop, Service & Repair Manuals', 'https://workshop-manuals.com/volkswagen/golf'), false, 'genérico sin años');
  assert.equal(own('1991 VOLKSWAGEN Golf III 3 Doors OEM Service and Repair', 'https://factorymanuals.net/products/golf-iii'), false, 'de pago');
  assert.equal(own('BMW 3 Series ( E 90) Service Manual 2005 2010', arch('x')), false, 'otro modelo');
  assert.equal(C.isOwnModelDocument(C.classifyDocument({title: 'BMW 3 Series ( E 90) Service Manual 2005 2010', url: arch('x')}, bmw), bmw), false, 'parcial');
  const noGen = {brand: 'Volkswagen', model: 'Golf'};
  assert.equal(C.isOwnModelDocument(C.classifyDocument({title: 'Volkswagen Golf repair manual', url: arch('x')}, noGen), noGen), true, 'sin generación: basta el modelo');
});

test('readableText conserva el orden y quita navegación', () => {
  const t = C.readableText('[Skip to content](#a)\n# Timing belt - removal\n![img](x.png)\n1. Remove the [engine cover](/c).\n2. Slacken the tensioner.\nItem added to your cart\n2. Slacken the tensioner.\n© 2024 · · ·');
  assert.equal(t, 'Timing belt - removal\n1. Remove the engine cover.\n2. Slacken the tensioner.');
});

test('solo manuales de reparación: fuera usuario, accesorios, catálogos y fichas', () => {
  const r = (id, t) => keep(id, t, arch('x'));
  for (const [id, t] of [
    [clio, "Renault 2009 Clio User's Manual"], [clio, 'Renault 2009 CLIO Specification'],
    [corolla, "Toyota Corolla 2003 Owner's Manual"], [bmw, "BMW 2004, R-320CD, 2004 3 Series Owner's manual"],
    [ibiza, 'Seat Ibiza 2004 Installation Manual for Double DIN kit'], [ibiza, 'Despiece. Seat. Ibiza 2004'],
    [golf, 'Volkswagen Golf 1995 Betriebsanleitung'], [golf, 'VW Golf III 1994 manual del propietario'],
    [golf, 'Volkswagen Golf 1993 radio Gamma manual'], [golf, 'VW Golf 1992 Prospekt'],
  ]) assert.match(r(id, t).reason || '', /no es manual de reparación/, t);
  for (const [id, t] of [[golf, 'Volkswagen 1995 Volkswagen Golf III GL Repair manual'], [ibiza, 'Seat Ibiza (02-08)'],
    [golf, 'VW Golf III 1991-1997 Reparaturleitfaden Motor'], [clio, 'Renault Clio III 2006-2009 manual de taller']])
    assert.equal(r(id, t).keep, true, t);
});

test('manuales completos frente a extractos (casos reales de archive.org)', () => {
  // Extracto de 17 páginas y 477 KB que salía como único resultado del Golf III.
  assert.equal(C.manualCompleteness({megabytes: 0.477}).level, 'extracto');
  assert.equal(C.manualCompleteness({pages: 742}).level, 'completo');   // Bentley Golf III (préstamo)
  assert.equal(C.manualCompleteness({pages: 298}).level, 'completo');   // Haynes Golf & Vento 92-96
  assert.equal(C.manualCompleteness({megabytes: 208}).level, 'completo'); // Bentley 1999-2005, libre
  assert.equal(C.manualCompleteness({pages: 60}).level, 'parcial');
  assert.equal(C.manualCompleteness({}).level, 'desconocido');
  const free742 = C.manualRank('completo', {pages: 742}), free298 = C.manualRank('completo', {pages: 298});
  const partial = C.manualRank('parcial', {pages: 60}), lend = C.manualRank('completo', {pages: 742, lending: true});
  assert.ok(free742 < free298 && free298 < partial && partial < lend, [free742, free298, partial, lend].join());
});

test('manuales de servicio (Haynes, Chilton, "Service and Repair") fuera; los técnicos se quedan', () => {
  for (const t of ['VW Golf and Vento (92-96) Service and Repair Manual', 'Volkswagen Golf Mk3 1995 Service & Repair Manual',
    'Volkswagen Golf III Service Manual 1992-1997', "Chilton's Volkswagen Golf 1993-97 repair manual", 'Haynes VW Golf 1992-1997',
    "VW Golf III So wird's gemacht", 'Manual de servicio Volkswagen Golf III 1993'])
    assert.match(keep(golf, t, arch('x')).reason, /manual de servicio/, t);
  for (const t of ['Volkswagen Golf III 1992-1997 Reparaturleitfaden Motor', 'Volkswagen Golf III Werkstatthandbuch 1993',
    'Volkswagen Golf III 1995 workshop manual', 'Manual de taller Volkswagen Golf III 1994'])
    assert.equal(keep(golf, t, arch('x')).keep, true, t);
  assert.ok(C.isServiceManual('VW Golf & Jetta Service and Repair Manual\n© Haynes Publishing 1997'), 'portada');
  assert.ok(!C.isServiceManual('Reparaturleitfaden Golf 1992 ➤ 4-Zyl. Einspritzmotor Mechanik'));
});

test('manual técnico o de servicio también por páginas y tamaño', () => {
  const k = x => C.manualKind(x).kind;
  assert.equal(k({title: 'VW Golf III Service Manual', pages: 300}), 'servicio');
  assert.equal(k({title: 'Bentley VW Golf GTI Jetta Service Manual 1993-1999', pages: 900}), 'técnico', 'manual de fábrica: muy extenso');
  assert.equal(k({title: 'Golf III Service Manual', megabytes: 120}), 'técnico');
  assert.equal(k({title: 'Golf III Service Manual', megabytes: 25}), 'servicio');
  assert.equal(k({title: 'Haynes VW Golf', pages: 900}), 'servicio', 'Haynes nunca');
  assert.equal(k({title: 'Golf III Reparaturleitfaden Motor', pages: 60}), 'técnico', 'técnico aunque sea corto');
  assert.equal(k({title: 'Golf III repair manual', pages: 90}), 'dudoso');
  assert.equal(k({title: 'Golf III repair manual', pages: 640}), 'técnico');
  assert.equal(keep(golf, 'VW Golf III 1993 Service Manual', arch('x')).keep, false, 'sin tamaño: servicio');
  assert.equal(C.classifyDocument({title: 'VW Golf III 1993 Service Manual', url: arch('x')}, golf, {pages: 820}).keep, true, 'con 820 págs: técnico');
});
