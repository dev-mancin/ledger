import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calcularMes, regularizacionAnual, cajaYReserva, avisosVencimiento, calendarioDoble, generarICS, librosObligatorios,
  rucValido, validarCompra, resumenCompras, parsearSire, totalesVentasSire, detectarInconsistencias, resumenMensual, aCSV } from '../web/js/engine/index.js';

const reglas = JSON.parse(readFileSync(new URL('../web/js/data/reglas-2026.json', import.meta.url)));
const cronReg = JSON.parse(readFileSync(new URL('../web/js/data/cronograma-registros-2026.json', import.meta.url)));

test('IGV: retenciones y percepciones reducen el pago y generan saldo a favor', () => {
  const r = calcularMes('RMT', { periodo: '2026-03', ingresos: 10000, compras: 4000, igv_ventas: 1800, igv_compras: 720, retenciones_igv: 100, percepciones_igv: 50 }, { ingresos_previos_ejercicio: 0 }, reglas);
  assert.equal(r.igv.a_pagar, 930);
  const s = calcularMes('RMT', { periodo: '2026-03', ingresos: 1000, compras: 0, igv_ventas: 180, igv_compras: 0, retenciones_igv: 300 }, {}, reglas);
  assert.equal(s.igv.a_pagar, 0); assert.equal(s.igv.saldo_favor, 120);
});

test('regularización anual: RMT 10% hasta 15 UIT y 29.5% el exceso; RER/NRUS no aplican', () => {
  const r = regularizacionAnual('RMT', { ingresos: 400000, costos_gastos: 300000, pagos_cuenta: 4000 }, reglas);
  assert.equal(r.renta_neta, 100000);
  assert.equal(r.impuesto, Math.round((82500 * 0.1 + 17500 * 0.295) * 100) / 100);
  assert.equal(r.a_pagar, Math.round((r.impuesto - 4000) * 100) / 100);
  assert.equal(regularizacionAnual('RG', { ingresos: 100000, costos_gastos: 40000, pagos_cuenta: 20000 }, reglas).impuesto, 17700);
  assert.equal(regularizacionAnual('RER', {}, reglas).aplica, false);
  const p = regularizacionAnual('RG', { ingresos: 1000, costos_gastos: 3000, pagos_cuenta: 15 }, reglas);
  assert.equal(p.impuesto, 0); assert.equal(p.a_favor, 15); assert.equal(p.perdida, 2000);
});

test('caja: reserva de impuestos pendientes y uso del fondo de detracciones', () => {
  const calculos = [{ periodo: '2026-01', total: 500 }, { periodo: '2026-02', total: 300 }, { periodo: '2026-03', total: 200 }];
  const c = cajaYReserva({ saldo_caja: 1000, detracciones_depositadas: 400, detracciones_usadas: 100, calculos, obligaciones: { '2026-01': { pagado: true } } });
  assert.equal(c.reserva, 500); assert.equal(c.fondo_detracciones, 300); assert.equal(c.reserva_en_caja, 200); assert.equal(c.disponible, 800); assert.ok(c.alcanza);
  const f = cajaYReserva({ saldo_caja: 100, calculos, obligaciones: {} });
  assert.equal(f.faltante, 900); assert.equal(f.alcanza, false);
});

test('avisos 5/2/0 días y vencidos; presentadas y sin movimiento no avisan', () => {
  const v = [{ periodo: '2026-01', vence: '2026-02-16' }, { periodo: '2026-02', vence: '2026-03-16' }, { periodo: '2026-03', vence: '2026-04-17' }, { periodo: '2026-04', vence: '2026-05-18' }, { periodo: '2026-05', vence: '2026-06-20' }];
  const a = avisosVencimiento(v, { '2026-04': { declaracion: 'presentada' } }, '2026-03-16');
  assert.equal(a.length, 2);
  assert.equal(a[0].periodo, '2026-01'); assert.equal(a[0].nivel, 'critico'); assert.match(a[0].titulo, /Vencida hace 28/);
  assert.equal(a[1].nivel, 'critico'); assert.match(a[1].titulo, /HOY/);
  assert.equal(avisosVencimiento(v, {}, '2026-04-15').find((x) => x.periodo === '2026-03').nivel, 'alto');
  assert.equal(avisosVencimiento(v, {}, '2026-04-12').find((x) => x.periodo === '2026-03').nivel, 'aviso');
  assert.equal(avisosVencimiento(v, { '2026-01': { declaracion: 'sin_movimiento' } }, '2026-02-16').length, 0);
});

test('calendario doble + ICS con alarmas 5/2/0', () => {
  const venc = [{ periodo: '2026-01', vence: '2026-02-16' }];
  const d = calendarioDoble(venc, cronReg, 1, { '2026-01': { pagado: true } });
  assert.equal(d[0].registros_vence, '2026-02-16'); assert.equal(d[0].pagado, true);
  const ics = generarICS(d);
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 2);
  for (const t of ['TRIGGER:-P5D', 'TRIGGER:-P2D', 'TRIGGER:-P0D']) assert.ok(ics.includes(t));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20260216'));
});

test('cronograma de registros 2026 completo', () => {
  assert.equal(Object.keys(cronReg.periodos).length, 12);
  for (const f of Object.values(cronReg.periodos)) assert.equal(f.length, 7);
  assert.equal(cronReg.periodos['2026-12'][6], '2027-01-25');
});

test('libros obligatorios por tramo', () => {
  const uit = reglas.uit;
  assert.deepEqual(librosObligatorios('NRUS', 1, reglas).libros, []);
  assert.equal(librosObligatorios('RER', 1, reglas).libros.length, 2);
  assert.ok(librosObligatorios('RMT', 100 * uit, reglas).libros.includes('Libro Diario de Formato Simplificado'));
  assert.ok(librosObligatorios('RMT', 400 * uit, reglas).libros.includes('Libro Mayor'));
  const g = librosObligatorios('RG', 800 * uit, reglas);
  assert.ok(g.libros.includes('Libro de Inventarios y Balances')); assert.equal(g.validar, true);
});

test('RUC: dígito verificador', () => {
  assert.ok(rucValido('20100070970'));   // SUNAT-ejemplo conocido (Supermercados Peruanos)
  assert.equal(rucValido('20100070971'), false);
  assert.equal(rucValido('12345678901'), false);
  assert.equal(rucValido('2010007097'), false);
});

const base = { periodo: '2026-03-01', fecha_emision: '2026-03-10', tipo_doc: '01', serie: 'F001', numero: '1', ruc_proveedor: '20100070970', base: 1000, igv: 180, total: 1180, relacionado_giro: true, medio_pago: 'bancarizado' };
test('validador de compras', () => {
  assert.equal(validarCompra(base, reglas).credito, 'si');
  assert.equal(validarCompra({ ...base, tipo_doc: '03' }, reglas).credito, 'no');
  assert.equal(validarCompra({ ...base, relacionado_giro: false }, reglas).credito, 'no');
  assert.equal(validarCompra({ ...base, relacionado_giro: null }, reglas).credito, 'revisar');
  assert.equal(validarCompra({ ...base, base: 2000, igv: 360, total: 2360, medio_pago: 'efectivo' }, reglas).credito, 'no');
  assert.equal(validarCompra({ ...base, fecha_emision: '2024-12-10' }, reglas).credito, 'no');
  assert.ok(validarCompra({ ...base, fecha_emision: '2026-04-10' }, reglas).hallazgos.some((x) => x.codigo === 'fecha_posterior'));
  assert.ok(validarCompra({ ...base, igv: 100, total: 1100 }, reglas).hallazgos.some((x) => x.codigo === 'igv_distinto'));
  assert.ok(validarCompra({ ...base, ruc_proveedor: '20100070971' }, reglas).hallazgos.some((x) => x.codigo === 'ruc_invalido'));
  const det = validarCompra({ ...base, sujeto_detraccion: true }, reglas);
  assert.ok(det.hallazgos.some((x) => x.codigo === 'detraccion_pendiente')); assert.equal(det.credito, 'revisar');
  assert.equal(validarCompra({ ...base, sujeto_detraccion: true, detraccion_depositada: true }, reglas).credito, 'si');
  const r = resumenCompras([base, { ...base, numero: '2', tipo_doc: '03' }, { ...base, numero: '3', relacionado_giro: null }], reglas);
  assert.equal(r.igv_credito, 180); assert.equal(r.igv_perdido, 180); assert.equal(r.igv_revisar, 180);
});

test('SIRE: lee columnas por nombre, distintos separadores, notas de crédito restan', () => {
  const txt = 'Periodo|Fecha de Emisión|Tipo CP/Doc.|Serie del CDP|Nro CP o Doc. Nro Inicial (Rango)|Nro Doc|BI Gravado DG|IGV / IPM DG|Total CP\n'
    + '202603|10/03/2026|01|F001|00000012|20100070970|1000.00|180.00|1180.00\n'
    + '202603|12/03/2026|07|FC01|3|20100070970|100.00|18.00|118.00\n'
    + '202603|xx|01|F001|5|20100070970|1|1|1\n';
  const r = parsearSire(txt, 'compras');
  assert.equal(r.filas.length, 2); assert.equal(r.errores.length, 1);
  assert.equal(r.filas[0].numero, '12'); assert.equal(r.filas[0].periodo, '2026-03-01');
  assert.equal(r.filas[1].igv, -18);
  const csv = 'fecha emision,tipo,serie,numero,ruc,base,igv\n2026-03-01,01,F1,9,20100070970,50,9';
  assert.equal(parsearSire(csv, 'compras').filas.length, 1);
  const falta = parsearSire('a;b\n1;2', 'compras'); assert.ok(falta.columnasFaltantes.includes('fecha'));
  const ventas = parsearSire('Fecha de Emisión;Tipo CP/Doc.;BI Gravado DG;IGV / IPM DG\n01/03/2026;01;1000;180\n05/03/2026;03;500;90\n', 'ventas');
  assert.deepEqual(totalesVentasSire(ventas.filas), { '2026-03': { ingresos: 1500, igv_ventas: 270 } });
});

test('inconsistencias', () => {
  const regs = [{ periodo: '2026-01', ingresos: 1000, compras: 0 }, { periodo: '2026-03', ingresos: 500, compras: 0, igv_ventas: 10 }];
  const calc = [{ periodo: '2026-01', total: 150 }];
  const r = detectarInconsistencias({ perfil: {}, registros: regs, obligaciones: { '2026-01': { declaracion: 'presentada', pagado: false }, '2026-03': { declaracion: 'sin_movimiento' } }, calculos: calc, reglas, hoy: new Date(2026, 5, 10) });
  const cod = r.map((x) => x.codigo);
  for (const c of ['mes_hueco', 'sin_mov_con_datos', 'declarado_sin_pago', 'igv_ventas_atipico']) assert.ok(cod.includes(c), c);
  const d = detectarInconsistencias({ perfil: {}, registros: [{ periodo: '2026-03', ingresos: 1, compras: 1, igv_compras: 100 }], comprasDetalle: [{ periodo: '2026-03-01', igv: 18 }], reglas, hoy: new Date(2026, 5, 1) });
  assert.ok(d.some((x) => x.codigo === 'detalle_vs_registro'));
});

test('resumen mensual y CSV', () => {
  const calculo = calcularMes('RMT', { periodo: '2026-03', ingresos: 1000, compras: 200 }, {}, reglas);
  const r = resumenMensual({ perfil: { nombre: 'Bodega', ruc: '20100070970', regimen_actual: 'RMT' }, periodo: '2026-03', registro: { ingresos: 1000, compras: 200 }, calculo, obligacion: null, compras: [], reglas });
  const csv = aCSV(r.filas);
  assert.ok(csv.startsWith('﻿Periodo;2026-03'));
  assert.ok(csv.includes('TOTAL A PAGAR'));
  assert.ok(aCSV([['=SUMA(1)']]).includes("'=SUMA"));
});
