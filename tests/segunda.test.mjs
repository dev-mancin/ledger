import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calcularSegundaMes, calcularSegunda, calcularPrimera, analizar, resumenCategorias } from '../web/js/engine/index.js';

const reglas = JSON.parse(readFileSync(new URL('../web/js/data/reglas-2026.json', import.meta.url), 'utf8'));
const reg = (periodo, extra = {}) => ({ periodo, ingresos: 0, compras: 0, ...extra });
const hoy = new Date(2026, 11, 4);

test('2ª: intereses de S/ 1,000 -> deduce 20%, 6.25% sobre S/ 800 = S/ 50', () => {
  const m = calcularSegundaMes(reg('2026-03', { intereses: 1000 }), reglas);
  assert.deepEqual([m.base, m.deduccion, m.neta, m.impuesto, m.total], [1000, 200, 800, 50, 50]);
});

test('2ª: dividendos de S/ 1,000 -> 5% sin deducción = S/ 50', () => {
  const m = calcularSegundaMes(reg('2026-03', { dividendos: 1000 }), reglas);
  assert.equal(m.base, 0);
  assert.equal(m.impuesto_dividendos, 50);
  assert.equal(m.total, 50);
});

test('2ª: alquiler de muebles 2,000 + dividendos 1,000 - retención 30 = 120 a pagar', () => {
  const m = calcularSegundaMes(reg('2026-03', { alquiler_muebles: 2000, dividendos: 1000, retenciones_2da: 30 }), reglas);
  assert.equal(m.impuesto, 150);
  assert.equal(m.total, 120);
});

test('2ª: retención mayor que el impuesto -> total 0 y saldo a favor', () => {
  const m = calcularSegundaMes(reg('2026-03', { regalias: 100, retenciones_2da: 20 }), reglas);
  assert.equal(m.impuesto, 5);
  assert.equal(m.total, 0);
  assert.equal(m.a_favor, 15);
});

test('1ª y 2ª comparten el 5% efectivo sobre la renta bruta', () => {
  assert.equal(calcularPrimera(1000, reglas), calcularSegundaMes(reg('2026-01', { ganancia_capital: 1000 }), reglas).impuesto);
});

test('calcularSegunda suma los meses y ordena por periodo', () => {
  const r = calcularSegunda([reg('2026-02', { intereses: 400 }), reg('2026-01', { intereses: 600, retenciones_2da: 10 })], reglas);
  assert.deepEqual(r.meses.map((m) => m.periodo), ['2026-01', '2026-02']);
  assert.equal(r.totales.base, 1000);
  assert.equal(r.totales.impuesto, 50);
  assert.equal(r.totales.retenciones, 10);
  assert.equal(r.totales.a_pagar, 40);
});

test('analizar: perfil con 2ª, 1ª y 5ª arma el resumen por categoría', () => {
  const perfil = { tipo_persona: 'natural', rentas: ['1', '2', '5'] };
  const registros = [reg('2026-01', { alquileres_1ra: 1000, intereses: 1000, dividendos: 1000, ingresos_5ta: 4000 })];
  const res = analizar(perfil, registros, reglas, hoy);
  assert.equal(res.segunda.totales.impuesto, 100);
  const por = Object.fromEntries(res.resumen.categorias.map((c) => [c.id, c]));
  assert.equal(por['1'].aplica, true);
  assert.equal(por['1'].impuesto, 50);
  assert.equal(por['2'].impuesto, 100);
  assert.equal(por['2'].ingresos, 2000);
  assert.equal(por['3'].aplica, false);
  assert.equal(por['4-5'].aplica, true);
  assert.equal(por['4-5'].ingresos, 4000);
});

test('resumen: categorías que no aplican no suman, y sin registros quedan marcadas como pendientes', () => {
  const perfil = { tipo_persona: 'natural', rentas: ['2'] };
  const res = analizar(perfil, [], reglas, hoy);
  const r = resumenCategorias(perfil, res, reglas);
  assert.equal(r.categorias.find((c) => c.id === '2').pendiente, true);
  assert.equal(r.categorias.filter((c) => c.aplica).length, 1);
  assert.equal(r.total_impuesto, 0);
});

test('sin 2ª en el perfil, analizar no calcula segunda', () => {
  const res = analizar({ tipo_persona: 'natural', rentas: ['5'] }, [], reglas, hoy);
  assert.equal(res.segunda, null);
});
