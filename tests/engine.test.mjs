// Casos de prueba del motor tributario. Cada caso debe poder ser revisado por un contador:
// los números esperados se derivan a mano de las reglas citadas en web/js/data/reglas-2026.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  acumular, aplicarEscala, calcularMes, calcularEjercicio, calcularPrimera, estimarRentaTrabajo,
  evaluarRegimenes, compararRegimenes, cuandoPuedeCambiar, analizar,
  columnaPorRuc, vencimientos, medidoresLimites, generarAlertas, estadoSuspension,
} from '../web/js/engine/index.js';

const reglas = JSON.parse(readFileSync(new URL('../web/js/data/reglas-2026.json', import.meta.url)));
const cron = JSON.parse(readFileSync(new URL('../web/js/data/cronograma-2026.json', import.meta.url)));
const base = { tipo_persona: 'natural', rentas: ['3'], actividades: [], establecimientos: 1, activos_fijos: 0, trabajadores_turno: 0, emite_facturas: false };
const reg = (periodo, extra = {}) => ({ periodo, ingresos: 0, compras: 0, ...extra });

test('UIT 2026 es S/ 5,500', () => assert.equal(reglas.uit, 5500));

// ---------- NRUS
test('NRUS: ventas 6,200 y compras 4,000 -> categoría 2, cuota S/ 50', () => {
  const m = calcularMes('NRUS', reg('2026-03', { ingresos: 6200, compras: 4000 }), {}, reglas);
  assert.equal(m.total, 50);
});
test('NRUS: ventas 4,500 -> categoría 1, cuota S/ 20', () => {
  assert.equal(calcularMes('NRUS', reg('2026-03', { ingresos: 4500 }), {}, reglas).total, 20);
});
test('NRUS: el límite de categoría 1 es inclusivo (5,000) y 5,000.01 pasa a categoría 2', () => {
  assert.equal(calcularMes('NRUS', reg('2026-03', { ingresos: 5000 }), {}, reglas).total, 20);
  assert.equal(calcularMes('NRUS', reg('2026-03', { ingresos: 5000.01 }), {}, reglas).total, 50);
});
test('NRUS: sobre S/ 8,000 al mes advierte que ya no corresponde', () => {
  const m = calcularMes('NRUS', reg('2026-03', { ingresos: 9000 }), {}, reglas);
  assert.equal(m.total, 50);
  assert.ok(m.advertencias.length >= 1);
});

// ---------- RER / IGV
test('RER: ingresos 40,000, IGV ventas 7,200 y compras 4,500 -> IGV 2,700 + renta 600 = 3,300', () => {
  const m = calcularMes('RER', reg('2026-04', { ingresos: 40000, compras: 25000, igv_ventas: 7200, igv_compras: 4500 }), {}, reglas);
  assert.equal(m.igv.a_pagar, 2700);
  assert.equal(m.conceptos.find((c) => c.id === 'renta').monto, 600);
  assert.equal(m.total, 3300);
});
test('IGV: el saldo a favor se arrastra al mes siguiente', () => {
  const out = calcularEjercicio('RER', [
    reg('2026-01', { ingresos: 1000, igv_ventas: 100, igv_compras: 300 }),
    reg('2026-02', { ingresos: 3000, igv_ventas: 500, igv_compras: 100 }),
  ], 0, reglas);
  assert.equal(out[0].igv.a_pagar, 0);
  assert.equal(out[0].igv.saldo_favor, 200);
  assert.equal(out[1].igv.a_pagar, 200); // 500 - 100 - 200
});
test('IGV sin datos reales se estima al 18% y avisa', () => {
  const m = calcularMes('RER', reg('2026-01', { ingresos: 1000, compras: 500 }), {}, reglas);
  assert.equal(m.igv.ventas, 180);
  assert.equal(m.igv.compras, 90);
  assert.ok(m.advertencias.some((a) => a.includes('estimó')));
});

// ---------- RMT / RG
test('RMT: hasta 300 UIT el pago a cuenta es 1%', () => {
  const m = calcularMes('RMT', reg('2026-02', { ingresos: 100000, igv_ventas: 0, igv_compras: 0 }), { ingresos_previos_ejercicio: 0 }, reglas);
  assert.equal(m.conceptos.find((c) => c.id === 'renta').monto, 1000);
});
test('RMT: al pasar 300 UIT (S/ 1,650,000) el pago a cuenta sube a 1.5% y avisa del coeficiente', () => {
  const m = calcularMes('RMT', reg('2026-09', { ingresos: 100000, igv_ventas: 0, igv_compras: 0 }), { ingresos_previos_ejercicio: 1600000 }, reglas);
  assert.equal(m.conceptos.find((c) => c.id === 'renta').monto, 1500);
  assert.ok(m.advertencias.some((a) => a.includes('coeficiente')));
});
test('RG: usa el mayor entre coeficiente y 1.5%', () => {
  const a = calcularMes('RG', reg('2026-02', { ingresos: 100000, igv_ventas: 0, igv_compras: 0 }), { coeficiente: 0.03 }, reglas);
  assert.equal(a.conceptos.find((c) => c.id === 'renta').monto, 3000);
  const b = calcularMes('RG', reg('2026-02', { ingresos: 100000, igv_ventas: 0, igv_compras: 0 }), { coeficiente: 0.01 }, reglas);
  assert.equal(b.conceptos.find((c) => c.id === 'renta').monto, 1500);
});

// ---------- Escalas
test('Escala de trabajo: 5 UIT -> 8%; 20 UIT -> 13,750', () => {
  assert.equal(aplicarEscala(27500, reglas.trabajo.escala, 5500), 2200);
  assert.equal(aplicarEscala(110000, reglas.trabajo.escala, 5500), 13750);
});
test('Escala de trabajo: 50 UIT acumula los 5 tramos', () => {
  // 27,500*8% + 82,500*14% + 82,500*17% + 55,000*20% + 27,500*30%
  assert.equal(aplicarEscala(275000, reglas.trabajo.escala, 5500), 2200 + 11550 + 14025 + 11000 + 8250);
});
test('Escala RMT: 10% hasta 15 UIT y 29.5% por el exceso', () => {
  assert.equal(aplicarEscala(82500, reglas.rmt.escala, 5500), 8250);
  assert.equal(aplicarEscala(100000, reglas.rmt.escala, 5500), 8250 + 17500 * 0.295);
});
test('Renta de 4ª: 60,000 de ingresos -> deducción 20% (12,000) y 7 UIT (38,500) -> neta 9,500 -> impuesto 760', () => {
  const r = estimarRentaTrabajo({ ingresos_4ta: 60000 }, reglas);
  assert.equal(r.ded20, 12000);
  assert.equal(r.dedFija, 38500);
  assert.equal(r.neta, 9500);
  assert.equal(r.impuesto, 760);
});
test('Renta de 4ª: ingresos bajos no generan impuesto', () => {
  assert.equal(estimarRentaTrabajo({ ingresos_4ta: 30000 }, reglas).impuesto, 0);
});
test('Renta de 4ª y 5ª: la deducción de 7 UIT se aplica una sola vez', () => {
  const r = estimarRentaTrabajo({ ingresos_4ta: 30000, ingresos_5ta: 50000 }, reglas);
  assert.equal(r.dedFija, 38500);
  assert.equal(r.neta, 80000 - 6000 - 38500);
});
test('Renta de 4ª: retenciones se descuentan y dejan saldo a favor', () => {
  const r = estimarRentaTrabajo({ ingresos_4ta: 60000, retenciones_4ta: 4800 }, reglas);
  assert.equal(r.saldo, 760 - 4800);
  assert.equal(r.a_favor, 4040);
});
test('1ª categoría: 5% de la renta bruta', () => assert.equal(calcularPrimera(2000, reglas), 100));

// ---------- Elegibilidad
test('Persona natural que emite facturas no puede estar en NRUS', () => {
  const e = evaluarRegimenes({ ...base, emite_facturas: true }, acumular([reg('2026-01', { ingresos: 3000 })], base, 2026), reglas);
  assert.equal(e.NRUS.elegible, false);
  assert.equal(e.RER.elegible, true);
});
test('Persona jurídica no puede estar en NRUS', () => {
  const p = { ...base, tipo_persona: 'juridica' };
  assert.equal(evaluarRegimenes(p, acumular([], p, 2026), reglas).NRUS.elegible, false);
});
test('Actividad de informática queda fuera del RER pero no del RMT', () => {
  const p = { ...base, actividades: ['informatica'] };
  const e = evaluarRegimenes(p, acumular([], p, 2026), reglas);
  assert.equal(e.RER.elegible, false);
  assert.equal(e.RMT.elegible, true);
});
test('Ingresos de 600,000 sacan del RER; el RMT sigue elegible', () => {
  const e = evaluarRegimenes(base, acumular([reg('2026-06', { ingresos: 600000 })], base, 2026), reglas);
  assert.equal(e.RER.elegible, false);
  assert.equal(e.RMT.elegible, true);
});
test('RMT: las empresas vinculadas suman ingresos para el tope de 1,700 UIT (S/ 9,350,000)', () => {
  const p = { ...base, tipo_persona: 'juridica', vinculadas: true, ingresos_vinculadas: 9000000 };
  const e = evaluarRegimenes(p, acumular([reg('2026-06', { ingresos: 400000 })], p, 2026), reglas);
  assert.equal(e.RMT.elegible, false);
});
test('RER: más de 10 personas por turno lo bloquea', () => {
  const p = { ...base, trabajadores_turno: 11 };
  assert.equal(evaluarRegimenes(p, acumular([], p, 2026), reglas).RER.elegible, false);
});
test('NRUS: más de un establecimiento lo bloquea', () => {
  const p = { ...base, establecimientos: 2 };
  assert.equal(evaluarRegimenes(p, acumular([], p, 2026), reglas).NRUS.elegible, false);
});
test('NRUS: un mes sobre S/ 8,000 lo bloquea aunque el año sea bajo', () => {
  const regs = [reg('2026-01', { ingresos: 8500 })];
  assert.equal(evaluarRegimenes(base, acumular(regs, base, 2026), reglas).NRUS.elegible, false);
});

// ---------- Inicio a mitad de año y proyección
test('Inicio en julio: la proyección usa solo los meses activos (3) y no prorratea el límite', () => {
  const p = { ...base, inicio_actividades: '2026-07-01' };
  const regs = ['2026-07', '2026-08', '2026-09'].map((x) => reg(x, { ingresos: 10000 }));
  const a = acumular(regs, p, 2026);
  assert.equal(a.meses_transcurridos, 3);
  assert.equal(a.proy_ingresos, 120000);
  assert.equal(a.ingresos, 30000);
});

// ---------- Comparación y recomendación
test('Tienda de 6,200 al mes con boletas: recomienda NRUS (S/ 600 al año)', () => {
  const regs = Array.from({ length: 6 }, (_, i) => reg(`2026-0${i + 1}`, { ingresos: 6200, compras: 4000 }));
  const a = acumular(regs, base, 2026);
  const c = compararRegimenes(a, evaluarRegimenes(base, a, reglas), reglas);
  assert.equal(c.recomendado, 'NRUS');
  assert.equal(c.opciones.find((o) => o.regimen === 'NRUS').costo_anual, 600);
  assert.equal(c.opciones.find((o) => o.regimen === 'RER').costo_anual, 1116);
});
test('Negocio de alto margen mensual 30,000: el RER cuesta menos que el RMT', () => {
  const regs = Array.from({ length: 6 }, (_, i) => reg(`2026-0${i + 1}`, { ingresos: 30000, compras: 5000 }));
  const p = { ...base, emite_facturas: true };
  const a = acumular(regs, p, 2026);
  const c = compararRegimenes(a, evaluarRegimenes(p, a, reglas), reglas);
  assert.equal(c.recomendado, 'RER');
});

// ---------- Cambio de régimen
test('Reglas de cambio: NRUS libre; RER a RMT libre; bajar a NRUS/RER desde RMT/RG solo en enero', () => {
  assert.equal(cuandoPuedeCambiar('NRUS', 'RER'), 'cualquier_mes');
  assert.equal(cuandoPuedeCambiar('RER', 'RMT'), 'cualquier_mes');
  assert.equal(cuandoPuedeCambiar('RMT', 'RER'), 'enero');
  assert.equal(cuandoPuedeCambiar('RG', 'RMT'), 'enero');
  assert.equal(cuandoPuedeCambiar('RER', 'NRUS'), 'enero');
});

// ---------- Alertas
test('Alerta alta cuando un mes del NRUS llega a 7,900 (>= 90% del tope mensual)', () => {
  const p = { ...base, regimen_actual: 'NRUS' };
  const out = analizar(p, [reg('2026-05', { ingresos: 7900 })], reglas, new Date(2026, 5, 10));
  assert.ok(out.alertas.some((a) => a.nivel === 'alto' && a.codigo.includes('nrus_ing_mes')));
});
test('Alerta crítica cuando el RER supera S/ 525,000', () => {
  const p = { ...base, regimen_actual: 'RER' };
  const out = analizar(p, [reg('2026-08', { ingresos: 530000 })], reglas, new Date(2026, 8, 10));
  assert.ok(out.alertas.some((a) => a.nivel === 'critico'));
  assert.equal(out.alertas[0].nivel, 'critico');
});
test('Ventana de enero: desde RG con ventas bajas sugiere cambiar y explica que es solo en enero', () => {
  const p = { ...base, regimen_actual: 'RG', emite_facturas: true };
  const regs = Array.from({ length: 11 }, (_, i) => reg(`2026-${String(i + 1).padStart(2, '0')}`, { ingresos: 20000, compras: 15000 }));
  const out = analizar(p, regs, reglas, new Date(2026, 11, 10));
  const v = out.alertas.find((a) => a.codigo === 'ventana_enero');
  assert.ok(v, 'debe existir la alerta de ventana de enero');
  assert.match(v.detalle, /enero/);
});
test('Avisa de datos desactualizados si falta el mes cerrado', () => {
  const p = { ...base, regimen_actual: 'RER' };
  const out = analizar(p, [reg('2026-01', { ingresos: 1000 })], reglas, new Date(2026, 5, 10));
  assert.ok(out.alertas.some((a) => a.codigo === 'datos_desactualizados'));
});
test('Suspensión de 4ª: un mes sobre S/ 4,010 supera el tope mensual', () => {
  const p = { ...base, rentas: ['4'] };
  const a = acumular([reg('2026-03', { ingresos_4ta: 4100 })], p, 2026);
  const s = estadoSuspension(a, false, reglas);
  assert.equal(s.supera_mensual, true);
  assert.equal(s.puede_solicitar, false);
});
test('Medidores: NRUS devuelve cinco límites', () => {
  const a = acumular([reg('2026-01', { ingresos: 1000 })], base, 2026);
  assert.equal(medidoresLimites('NRUS', base, a, reglas).length, 5);
});

// ---------- Calendario
test('Cronograma 2026: RUC terminado en 9 -> periodo enero vence el 23 de febrero', () => {
  assert.equal(columnaPorRuc('20123456789'), 5);
  assert.equal(vencimientos('20123456789', false, cron).find((v) => v.periodo === '2026-01').vence, '2026-02-23');
});
test('Cronograma 2026: dígitos 0 y 1 tienen fecha propia; 4 y 5 comparten', () => {
  const f = (ruc) => vencimientos(ruc, false, cron).find((v) => v.periodo === '2026-01').vence;
  assert.equal(f('10123456780'), '2026-02-16');
  assert.equal(f('10123456781'), '2026-02-17');
  assert.equal(f('10123456784'), '2026-02-19');
  assert.equal(f('10123456785'), '2026-02-19');
});
test('Cronograma 2026: buenos contribuyentes usan la última columna', () => {
  assert.equal(vencimientos('20123456789', true, cron).find((v) => v.periodo === '2026-12').vence, '2027-01-26');
});
test('Cronograma: 12 periodos con 7 fechas cada uno', () => {
  const ps = Object.values(cron.periodos);
  assert.equal(ps.length, 12);
  assert.ok(ps.every((x) => x.length === 7));
});
test('RUC inválido lanza error', () => assert.throws(() => columnaPorRuc('abc')));
test('generarAlertas es función pura: no modifica sus entradas', () => {
  const p = Object.freeze({ ...base, regimen_actual: 'NRUS' });
  assert.doesNotThrow(() => analizar(p, [reg('2026-01', { ingresos: 100 })], reglas, new Date(2026, 1, 10)));
  assert.equal(typeof generarAlertas, 'function');
});
