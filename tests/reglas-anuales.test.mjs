import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { validarReglas } from '../web/js/data/validacion.js';
import { crearCargador, aniosSelector } from '../web/js/data/ejercicios.js';

const dir = new URL('../web/js/data/', import.meta.url);
const leer = async (u) => { const f = new URL(u.replace('js/data/', ''), dir); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; };
const { anios } = JSON.parse(readFileSync(new URL('ejercicios.json', dir), 'utf8'));
const UIT = { 2020: 4300, 2021: 4400, 2022: 4600, 2023: 4950, 2024: 5150, 2025: 5350, 2026: 5500 };

test('hay reglas válidas para cada año de 2020 a 2026, con su UIT', async () => {
  assert.deepEqual(anios, [2020, 2021, 2022, 2023, 2024, 2025, 2026]);
  for (const a of anios) {
    const r = await leer(`js/data/reglas-${a}.json`);
    assert.deepEqual(validarReglas(r), [], `reglas ${a}`);
    assert.equal(r.uit, UIT[a]); assert.equal(r.vigencia.desde, `${a}-01-01`); assert.equal(r.version, `${a}.1`);
    assert.equal(r.trabajo.suspension.anual, Math.round(UIT[a] * 8.75));
  }
});

test('el cargador entrega las reglas del año pedido; el cronograma sin archivo usa uno cercano como provisional', async () => {
  const c = crearCargador(leer, anios);
  for (const a of anios) assert.equal((await c.reglas(a)).uit, UIT[a]);
  assert.equal((await c.reglas(2020)).provisional, undefined);
  const cr = await c.cronograma(2021);
  assert.equal(cr.provisional, true); assert.equal(cr.anio_solicitado, 2021);
  assert.equal((await c.cronograma(2026)).provisional, undefined);
  assert.equal(aniosSelector(anios, new Date(2026, 5, 1))[0], 2020);
});
