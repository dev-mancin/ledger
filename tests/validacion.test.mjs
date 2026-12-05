import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validarReglas, validarCronograma, elegirRemotos } from '../web/js/data/validacion.js';

const leer = (f) => JSON.parse(readFileSync(new URL(`../web/js/data/${f}`, import.meta.url)));
const reglas = leer('reglas-2026.json'); const cron = leer('cronograma-2026.json');

test('las reglas y cronogramas incluidos pasan la validación', () => {
  assert.deepEqual(validarReglas(reglas), []);
  assert.deepEqual(validarCronograma(cron), []);
  assert.deepEqual(validarCronograma(leer('cronograma-registros-2026.json')), []);
});
test('reglas inválidas se rechazan', () => {
  assert.ok(validarReglas(null).length);
  assert.ok(validarReglas({ ...reglas, uit: -1 }).length);
  assert.ok(validarReglas({ ...reglas, tasa_igv: 18 }).length);
  assert.ok(validarReglas({ ...reglas, rmt: { ...reglas.rmt, escala: [] } }).length);
  const sinRg = { ...reglas }; delete sinRg.rg;
  assert.ok(validarReglas(sinRg).length);
});
test('cronograma inválido: fecha imposible, periodos faltantes, fechas previas al periodo', () => {
  const malo = structuredClone(cron); malo.periodos['2026-02'][0] = '2026-03-32';
  assert.ok(validarCronograma(malo).some((x) => /inválida/.test(x)));
  const corto = structuredClone(cron); delete corto.periodos['2026-12'];
  assert.ok(validarCronograma(corto).some((x) => /12 periodos/.test(x)));
  const previo = structuredClone(cron); previo.periodos['2026-06'][0] = '2026-05-10';
  assert.ok(validarCronograma(previo).some((x) => /anteriores/.test(x)));
  assert.ok(validarCronograma({}).length);
});
test('elegirRemotos: toma la última versión válida por año y descarta lo corrupto', () => {
  const v = [
    { version: '2027.1', vigente_desde: '2027-01-01', estado: 'borrador', contenido: { ...reglas, uit: 6000 } },
    { version: '2027.2', vigente_desde: '2027-06-01', estado: 'validado', contenido: { ...reglas, uit: 'x' } },
    { version: '2026.9', vigente_desde: '2026-01-01', estado: 'validado', contenido: reglas },
  ];
  const r = elegirRemotos(v, [{ anio: 2027, fuente: 'SUNAT', contenido: { periodos: {} } }]);
  assert.equal(r.reglas.get(2027).uit, 6000);
  assert.equal(r.reglas.get(2026).uit, 5500);
  assert.equal(r.cronogramas.size, 0);
  assert.equal(r.descartados.length, 2);
});
