// Términos de reparación en varios idiomas (rc-repair.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const R = createRequire(import.meta.url)('../rc-repair.js');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const start = html.indexOf('const repairs=') + 'const repairs='.length;
const repairs = JSON.parse(html.slice(start, html.indexOf('};', start) + 1));

test('las 330 reparaciones de 02 tienen términos para buscar en los manuales', () => {
  const c = R.coverage(repairs);
  assert.equal(c.total, 330);
  assert.deepEqual(c.missing, []);
});

test('términos del más concreto al más general, en es/en/de/fr', () => {
  const t = R.repairTerms({subsistema: 'Distribución', componente: 'Correa', operacion: 'Sustitución'});
  assert.deepEqual(t.slice(0, 5).map(x => `${x.lang}:${x.term}`), ['es:correa', 'en:timing belt', 'en:cam belt', 'de:Zahnriemen', 'fr:courroie de distribution']);
  assert.ok(t.some(x => x.level === 'operación' && x.term === 'removal'.replace('removal', 'renewal')));
});

test('componentes ambiguos según el subsistema', () => {
  const moto = R.repairTerms({subsistema: 'Transmisión secundaria', componente: 'Correa'});
  assert.ok(moto.some(x => x.term === 'drive belt') && !moto.some(x => x.term === 'timing belt'));
  const freno = R.repairTerms({subsistema: 'Freno de servicio', componente: 'Bombín'});
  const embrague = R.repairTerms({subsistema: 'Embrague', componente: 'Bombín'});
  assert.ok(freno.some(x => x.term === 'wheel cylinder') && embrague.some(x => x.term === 'clutch slave cylinder'));
});

test('título legible de la reparación', () => {
  assert.equal(R.repairTitle({sistema: 'Motor', subsistema: 'Distribución', componente: 'Correa', operacion: 'Sustitución'}), 'Distribución · Correa (sustitución)');
});
