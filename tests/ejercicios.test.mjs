import test from 'node:test';
import assert from 'node:assert/strict';
import { anioBase, marcarProvisional, aniosSelector, crearCargador } from '../web/js/data/ejercicios.js';
import { analizar } from '../web/js/engine/index.js';
import { readFileSync } from 'node:fs';

test('anioBase: elige el mayor año disponible que no supere el pedido', () => {
  assert.equal(anioBase([2026], 2026), 2026);
  assert.equal(anioBase([2026], 2027), 2026);
  assert.equal(anioBase([2026, 2027], 2027), 2027);
  assert.equal(anioBase([2026, 2028], 2027), 2026);
  assert.equal(anioBase([2026, 2027], 2025), 2026);
  assert.throws(() => anioBase([], 2026));
});

test('marcarProvisional no muta el original', () => {
  const o = { uit: 5500 };
  const p = marcarProvisional(o, 2027, 2026);
  assert.equal(o.provisional, undefined);
  assert.deepEqual([p.provisional, p.anio_solicitado, p.anio_base, p.uit], [true, 2027, 2026, 5500]);
});

test('aniosSelector: del primer ejercicio al año siguiente al actual', () => {
  assert.deepEqual(aniosSelector([2026], new Date(2026, 11, 4)), [2026, 2027]);
  assert.deepEqual(aniosSelector([2026, 2027], new Date(2027, 0, 5)), [2026, 2027, 2028]);
});

test('cargador: usa el año exacto si existe y provisional si no; guarda en caché', async () => {
  let lecturas = 0;
  const archivos = { 'js/data/reglas-2026.json': { uit: 5500 }, 'js/data/cronograma-2026.json': { periodos: {} } };
  const c = crearCargador(async (r) => { lecturas++; return archivos[r] || null; }, [2026]);
  const r26 = await c.reglas(2026);
  assert.equal(r26.provisional, undefined);
  const r27 = await c.reglas(2027);
  assert.equal(r27.provisional, true);
  assert.equal(r27.uit, 5500);
  const antes = lecturas;
  await c.reglas(2027);
  assert.equal(lecturas, antes);
  const c27 = await c.cronograma(2027);
  assert.equal(c27.provisional, true);
});

test('analizar respeta el ejercicio pedido aunque no haya registros de ese año', () => {
  const reglas = JSON.parse(readFileSync(new URL('../web/js/data/reglas-2026.json', import.meta.url), 'utf8'));
  const res = analizar({ tipo_persona: 'natural', rentas: ['5'] }, [{ periodo: '2026-03', ingresos: 0, compras: 0 }], reglas, new Date(2027, 0, 10), 2027);
  assert.equal(res.ejercicio, 2027);
  assert.equal(res.acum.registros.length, 0);
});

test('cargador: si el año tiene reglas pero no cronograma, el cronograma cae al último año que sí lo tiene (provisional)', async () => {
  const archivos = {
    'js/data/reglas-2026.json': { uit: 5500 }, 'js/data/reglas-2027.json': { uit: 5700 },
    'js/data/cronograma-2026.json': { periodos: { x: 1 } },
  };
  const c = crearCargador(async (r) => archivos[r] || null, [2026, 2027]);
  const r27 = await c.reglas(2027);
  assert.equal(r27.provisional, undefined);
  assert.equal(r27.uit, 5700);
  const k27 = await c.cronograma(2027);
  assert.equal(k27.provisional, true);
  assert.equal(k27.anio_base, 2026);
});

test('cargador: no sondea archivos de años que no están en la lista', async () => {
  const pedidos = [];
  const c = crearCargador(async (r) => { pedidos.push(r); return r.includes('2026') ? { v: 1 } : null; }, [2026]);
  await c.reglas(2028);
  assert.ok(!pedidos.some((p) => p.includes('2028')));
});
