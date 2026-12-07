import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearZip, leerZip, crc32, crearXlsx, leerXlsx, ESTILO } from '../web/js/engine/xlsx.js';
import { crearPlantillaXlsx, exportarRegistrosXlsx, exportarInformeXlsx, matrizDesdeCSV, filasDesdeMatriz } from '../web/js/engine/plantilla.js';

const COLS = ['ingresos', 'compras', 'igv_ventas', 'igv_compras', 'gastos'];
const NOMBRE = { ingresos: 'Ventas netas (sin IGV)', compras: 'Compras netas (sin IGV)', igv_ventas: 'IGV de ventas', igv_compras: 'IGV de compras', gastos: 'Gastos deducibles' };

test('crc32 conocido', () => assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926));

test('zip: ida y vuelta', async () => {
  const z = crearZip([{ nombre: 'a.txt', datos: new TextEncoder().encode('hola') }]);
  const r = await leerZip(z);
  assert.ok(r);
});

test('xlsx: ida y vuelta conserva textos y números', async () => {
  const b = crearXlsx([{ nombre: 'Registros', filas: [['Mes', 'Ventas'], ['2026-01', 1234.5], ['2026-02', null]] }]);
  const h = await leerXlsx(b);
  assert.equal(h[0].nombre, 'Registros');
  assert.equal(h[0].filas[1][0], '2026-01');
  assert.equal(h[0].filas[1][1], 1234.5);
  assert.equal(h[0].filas[2][1], null);
});

test('plantilla: 12 meses y solo columnas pedidas; se puede releer', async () => {
  const h = await leerXlsx(crearPlantillaXlsx({ cols: COLS, NOMBRE, ejercicio: 2026 }));
  assert.deepEqual(h.map((x) => x.nombre), ['Registros', 'Instrucciones']);
  assert.equal(h[0].filas.length, 16); // banner, nota, encabezado, 12 meses y totales
  assert.equal(h[0].filas[2].length, 1 + COLS.length);
  assert.equal(h[0].filas[2][0], 'Mes (AAAA-MM)');
  assert.equal(h[0].filas[3][0], '2026-01');
  assert.equal(h[0].filas[15][0], 'Total');
  assert.throws(() => filasDesdeMatriz(h[0].filas, COLS, NOMBRE), /datos/i);
});

test('exportar y reimportar conserva los datos', async () => {
  const registros = [{ periodo: '2026-03', ingresos: 1000, compras: 400, igv_ventas: null, igv_compras: 50, gastos: 20 }];
  const h = await leerXlsx(exportarRegistrosXlsx({ cols: COLS, NOMBRE, registros, ejercicio: 2026 }));
  const f = filasDesdeMatriz(h[0].filas, COLS, NOMBRE);
  assert.equal(f.length, 1);
  assert.equal(f[0].periodo, '2026-03');
  assert.equal(f[0].ingresos, 1000);
  assert.equal(f[0].igv_ventas, null);
  assert.equal(f[0].igv_compras, 50);
});

test('CSV: comillas, punto y coma, BOM y formatos de mes/monto', () => {
  const m = matrizDesdeCSV('﻿Mes (AAAA-MM);Ventas netas (sin IGV);Compras netas (sin IGV)\n01/2026;"S/ 1,200.50";300\n2026-02;;\n');
  const f = filasDesdeMatriz(m, COLS, NOMBRE);
  assert.equal(f.length, 1);
  assert.equal(f[0].periodo, '2026-01');
  assert.equal(f[0].ingresos, 1200.5);
  assert.equal(f[0].compras, 300);
});

test('CSV con nombres técnicos antiguos y mes duplicado', () => {
  const ok = filasDesdeMatriz(matrizDesdeCSV('periodo,ingresos,compras\n2026-01,100,50'), COLS, NOMBRE);
  assert.equal(ok[0].ingresos, 100);
  assert.throws(() => filasDesdeMatriz(matrizDesdeCSV('periodo,ingresos\n2026-01,1\n2026-01,2'), COLS, NOMBRE), /repet|dupl/i);
});


test('plantilla: es una tabla de Excel con totales y validaciones, y la hoja se lee sin tropezar con el banner ni los totales', async () => {
  const bytes = crearPlantillaXlsx({ cols: COLS, NOMBRE, ejercicio: 2026 });
  const zip = await leerZip(bytes);
  const tabla = new TextDecoder().decode(zip.get('xl/tables/table1.xml'));
  assert.match(tabla, /displayName="tblRegistros"/);
  assert.match(tabla, /totalsRowCount="1"/);
  const hoja = new TextDecoder().decode(zip.get('xl/worksheets/sheet1.xml'));
  assert.match(hoja, /<dataValidations count="5"/);
  assert.ok(hoja.includes('<tablePart r:id="rId1"/>'));
  const h = await leerXlsx(bytes);
  assert.throws(() => filasDesdeMatriz(h[0].filas, COLS, NOMBRE), /datos/i); // sin datos: solo avisa, no falla por el banner ni por «Total»
});

test('exportar con datos: totales calculados, y reimportar ignora la fila Total', async () => {
  const registros = [{ periodo: '2026-01', ingresos: 100, compras: 40, igv_ventas: 18, igv_compras: 7.2, gastos: 5 }, { periodo: '2026-02', ingresos: 50, compras: 10, igv_ventas: 9, igv_compras: 1.8, gastos: 0 }];
  const h = await leerXlsx(exportarRegistrosXlsx({ cols: COLS, NOMBRE, registros, ejercicio: 2026 }));
  const total = h[0].filas[h[0].filas.length - 1];
  assert.equal(total[0], 'Total'); assert.equal(total[1], 150); assert.equal(total[2], 50);
  const f = filasDesdeMatriz(h[0].filas, COLS, NOMBRE);
  assert.deepEqual(f.map((x) => x.periodo), ['2026-01', '2026-02']);
});

test('informe en Excel: tabla Concepto/Valor con números reales', async () => {
  const h = await leerXlsx(exportarInformeXlsx({ titulo: 'Bodega · Mayo 2026', subtitulo: 'Resumen', filas: [['Ventas', 1000], ['Régimen', 'RMT']], advertencias: ['Aviso de prueba'] }));
  assert.equal(h[0].nombre, 'Informe');
  assert.equal(h[0].filas[2][0], 'Concepto');
  assert.equal(h[0].filas[3][1], 1000);
  assert.equal(h[0].filas[4][1], 'RMT');
});
