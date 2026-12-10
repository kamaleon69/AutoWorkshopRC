// Lógica del importador de archivos del vehículo (rc-files.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const F = createRequire(import.meta.url)('../rc-files.js');

test('tipos de archivo y basura de ZIP', () => {
  assert.equal(F.fileKind('Manual Golf.ZIP'), 'zip');
  assert.equal(F.fileKind('foto.JPG'), 'image');
  assert.equal(F.fileKind('x', 'application/pdf'), 'pdf');
  assert.equal(F.fileKind('ficha.docx'), 'docx');
  assert.equal(F.fileKind('manual.rar'), 'archive');
  assert.equal(F.fileKind('manual.7z'), 'archive');
  assert.equal(F.fileKind('manual.xls'), 'unsupported');
  assert.ok(F.isJunkPath('__MACOSX/._img.jpg') && F.isJunkPath('a/.DS_Store') && F.isJunkPath('carpeta/'));
  assert.ok(!F.isJunkPath('Golf/motor/correa.pdf'));
});

test('clasificación por sistema (nombre y texto, varios idiomas)', () => {
  assert.equal(F.classify('zahnriemen_wechsel.pdf', 'Zahnriemen aus- und einbauen, Spanner'), 'Distribución');
  assert.equal(F.classify('scan001.jpg', 'Bremssattel ausbauen. Bremsscheibe prüfen. Bremsbeläge'), 'Frenos');
  assert.equal(F.classify('doc.pdf', 'Stromlaufplan Nr. 12 · Sicherung S5 · Relais'), 'Electricidad y esquemas');
  assert.equal(F.classify('permiso.jpg', 'PERMISO DE CIRCULACIÓN · Número de bastidor WVWZZZ1HZSW123456'), 'Documentación del vehículo');
  assert.equal(F.classify('IMG_2231.jpg', '', 'image'), 'Fotos sin texto');
  assert.equal(F.classify('notas.txt', 'hola'), 'Otros');
  assert.ok(F.isRepairDoc('golf3.pdf', 'Reparaturleitfaden Motor 1.9 TDI'));
  assert.ok(!F.isRepairDoc('seguro.pdf', 'Póliza de seguro a todo riesgo'));
});

test('datos del vehículo detectados', () => {
  assert.deepEqual(F.detectVins('Bastidor: WVWZZZ1HZSW123456 · ref 12345678901234567'), ['WVWZZZ1HZSW123456']);
  assert.deepEqual(F.detectKnownCodes('Motor AHU 1.9 TDI · también 1Z', ['1Z', 'AHU', 'ALE']), ['1Z', 'AHU']);
  assert.deepEqual(F.detectBrands('VW Golf III ... Volkswagen Golf ... Volkswagen', ['Audi', 'Volkswagen', 'SEAT']), ['Volkswagen']);
});

test('número de página de una hoja escaneada', () => {
  assert.equal(F.detectPageNumber('Motor\ntexto\nmás texto\nSeite 34'), 34);
  assert.equal(F.detectPageNumber('- 12 -\nDesmontaje de la culata\n...'), 12);
  assert.equal(F.detectPageNumber('Página 7 de 120\nFrenos'), 7);
  assert.equal(F.detectPageNumber('Texto sin número de página\nnada'), null);
});

test('ordenar: duplicados fuera, páginas en orden, nombres limpios y sin colisiones', () => {
  const items = [
    {id: 'a', name: 'IMG_9.jpg', path: 'fotos/IMG_9.jpg', category: 'Distribución', hash: 'h1', page: 12},
    {id: 'b', name: 'IMG_10.jpg', path: 'otras/IMG_10.jpg', category: 'Distribución', hash: 'h2', page: 11},
    {id: 'c', name: 'IMG_10 copia.jpg', path: 'otras/IMG_10 copia.jpg', category: 'Distribución', hash: 'h2', page: 11},
    {id: 'd', name: 'freno:delantero?.pdf', path: 'freno:delantero?.pdf', category: 'Frenos', hash: 'h3'},
    {id: 'e', name: 'Ficha_tecnica.PDF', path: 'Ficha_tecnica.PDF', category: 'Documentación del vehículo', hash: 'h4'},
  ];
  const r = F.organize(items);
  assert.equal(r.duplicates.length, 1);
  assert.equal(r.duplicates[0].duplicateOf, 'b');
  assert.deepEqual(r.plan.map(p => p.path), [
    'Documentación del vehículo/01 - Ficha tecnica.pdf',
    'Distribución/01 - IMG 10.jpg',
    'Distribución/02 - IMG 9.jpg',
    'Frenos/01 - freno delantero .pdf'.replace(' .pdf', '.pdf'),
  ]);
  assert.equal(r.messy, true);
  const idx = F.indexText(r.plan, items, 'Volkswagen Golf III');
  assert.match(idx, /## Distribución\n- 01 - IMG 10\.jpg \(página 11\)  ← otras\/IMG_10\.jpg/);
});

test('búsqueda de texto completo por página, sin acentos ni mayúsculas', () => {
  const docs = [
    {id: 'x', name: 'Manual Golf III', category: 'Motor', pages: ['Índice', 'Correa de distribución: desmontaje. Par de apriete del tensor 20 Nm.', 'Culata']},
    {id: 'y', name: 'Notas', category: 'Otros', pages: ['Cambiar la correa del alternador']},
  ];
  const h = F.searchDocs(docs, 'CORREA distribucion');
  assert.equal(h.length, 1);
  assert.deepEqual([h[0].id, h[0].page], ['x', 2]);
  assert.match(h[0].snippet, /Correa de distribución/);
  assert.equal(F.searchDocs(docs, 'correa').length, 2);
  assert.deepEqual(F.searchDocs(docs, 'a'), []);
});
