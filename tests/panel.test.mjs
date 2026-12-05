import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analizar } from '../web/js/engine/index.js';
import { WIDGETS, VISIBLES, GRAFICOS_DEFECTO, TIPOS, construirMetricas } from '../web/js/views/panel-widgets.js';

const reglas = JSON.parse(readFileSync(new URL('../web/js/data/reglas-2026.json', import.meta.url)));
const perfil = { nombre: 'X', rentas: ['3'], regimen_actual: 'RMT', ruc: '20100070970' };
const regs = [1, 2, 3].map((m) => ({ periodo: `2026-0${m}`, ingresos: 1000 * m, compras: 400 * m }));
const res = analizar(perfil, regs, reglas, new Date(2026, 3, 10), 2026);

test('catálogo del panel: anchos válidos, visibles existentes y gráficos por defecto coherentes', () => {
  for (const [id, w] of Object.entries(WIDGETS)) {
    const spans = w.spans.split(',').map(Number);
    assert.ok(spans.includes(w.span), `${id}: el ancho por defecto debe estar entre los permitidos`);
    assert.ok(spans.every((s) => [3, 4, 6, 8, 12].includes(s)), id);
  }
  for (const id of VISIBLES) assert.ok(WIDGETS[id], id);
  assert.equal(new Set(VISIBLES).size, VISIBLES.length);
  const m = construirMetricas({ res, ejercicio: 2026 });
  for (const g of Object.values(GRAFICOS_DEFECTO)) { assert.ok(m[g.metrica]); assert.ok(TIPOS.some((t) => t.id === g.tipo)); }
});

test('métricas: 12 meses, series con los datos del año y categorías para el circular', () => {
  const m = construirMetricas({ res, ejercicio: 2026 });
  assert.equal(m.ventas_compras.labels.length, 12);
  assert.deepEqual(m.ventas.series[0].datos.slice(0, 4), [1000, 2000, 3000, 0]);
  assert.deepEqual(m.compras.series[0].datos.slice(0, 3), [400, 800, 1200]);
  assert.equal(m.ventas_compras.multi, true);
  assert.equal(m.impuesto_mes.series[0].datos.length, 12);
  assert.equal(m.categorias.labels.length, m.categorias.series[0].datos.length);
  assert.ok(m.categorias.series[0].datos.every((v) => v > 0));
});
