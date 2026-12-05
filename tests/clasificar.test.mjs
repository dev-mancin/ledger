import test from 'node:test';
import assert from 'node:assert/strict';
import { clasificarFuente, derivarRentas, preguntasPendientes } from '../web/js/engine/index.js';

const nat = { tipo_persona: 'natural' };
const c = (f, p = nat) => clasificarFuente(f, p);

test('persona jurídica: siempre 3ª con confianza alta', () => {
  for (const origen of ['planilla', 'servicios', 'alquiler_inmueble', 'capital']) {
    const r = c({ origen }, { tipo_persona: 'juridica' });
    assert.equal(r.categoria, 3);
    assert.equal(r.confianza, 'alta');
  }
});

test('planilla y pensión -> 5ª; planilla con RxH es contradictorio y baja confianza', () => {
  assert.deepEqual([c({ origen: 'planilla', documento: 'boleta_pago' }).categoria, c({ origen: 'planilla', documento: 'boleta_pago' }).confianza], [5, 'alta']);
  assert.equal(c({ origen: 'pension' }).categoria, 5);
  const raro = c({ origen: 'planilla', documento: 'rxh' });
  assert.equal(raro.categoria, 5);
  assert.equal(raro.confianza, 'baja');
  assert.equal(raro.revisar_contador, true);
});

test('servicios independientes con RxH y sin subordinación ni negocio -> 4ª alta', () => {
  const r = c({ origen: 'servicios', documento: 'rxh', subordinacion: false, tiene_negocio_propio: false });
  assert.equal(r.categoria, 4);
  assert.equal(r.confianza, 'alta');
  assert.equal(r.revisar_contador, false);
});

test('servicios sin responder las preguntas -> 4ª pero con confianza media y preguntas pendientes', () => {
  const f = { origen: 'servicios', documento: 'rxh' };
  const r = c(f);
  assert.equal(r.categoria, 4);
  assert.equal(r.confianza, 'media');
  assert.deepEqual(preguntasPendientes(f).sort(), ['subordinacion', 'tiene_negocio_propio']);
});

test('servicios con subordinación -> 5ª con aviso de reclasificación', () => {
  const r = c({ origen: 'servicios', documento: 'rxh', subordinacion: true, tiene_negocio_propio: false });
  assert.equal(r.categoria, 5);
  assert.equal(r.confianza, 'media');
  assert.match(r.motivos.join(' '), /reclasificación/);
});

test('servicios con estructura empresarial o facturas -> 3ª', () => {
  assert.equal(c({ origen: 'servicios', documento: 'rxh', subordinacion: false, tiene_negocio_propio: true }).categoria, 3);
  assert.equal(c({ origen: 'servicios', documento: 'factura', subordinacion: false, tiene_negocio_propio: false }).categoria, 3);
});

test('servicios sin ningún documento -> 4ª y advierte formalizar', () => {
  const r = c({ origen: 'servicios', documento: 'ninguno', subordinacion: false, tiene_negocio_propio: false });
  assert.equal(r.categoria, 4);
  assert.match(r.motivos.join(' '), /recibos por honorarios/);
});

test('negocio -> 3ª; con boleta de pago es sospechoso', () => {
  assert.equal(c({ origen: 'negocio', documento: 'factura' }).confianza, 'alta');
  assert.equal(c({ origen: 'negocio', documento: 'boleta_pago' }).confianza, 'baja');
});

test('alquiler de inmueble -> 1ª, salvo que sea giro del negocio (3ª)', () => {
  assert.equal(c({ origen: 'alquiler_inmueble', es_giro_negocio: false }).categoria, 1);
  assert.equal(c({ origen: 'alquiler_inmueble', es_giro_negocio: false }).confianza, 'alta');
  assert.equal(c({ origen: 'alquiler_inmueble' }).confianza, 'media');
  assert.equal(c({ origen: 'alquiler_inmueble', es_giro_negocio: true }).categoria, 3);
});

test('alquiler de bienes muebles -> 2ª, salvo giro del negocio', () => {
  assert.equal(c({ origen: 'alquiler_mueble', es_giro_negocio: false }).categoria, 2);
  assert.equal(c({ origen: 'alquiler_mueble', es_giro_negocio: true }).categoria, 3);
});

test('capital -> 2ª; venta de activos: ocasional 2ª, habitual 3ª', () => {
  assert.equal(c({ origen: 'capital' }).categoria, 2);
  assert.equal(c({ origen: 'venta_activos', habitual: false }).categoria, 2);
  assert.equal(c({ origen: 'venta_activos', habitual: true }).categoria, 3);
});

test('origen desconocido lanza error', () => {
  assert.throws(() => c({ origen: 'otro' }), /desconocido/);
});

test('derivarRentas: unión sin repetir, ordenada, e indica si hay que revisar', () => {
  const r = derivarRentas([
    { origen: 'planilla', documento: 'boleta_pago' },
    { origen: 'alquiler_inmueble', es_giro_negocio: false, retiene_inquilino: false },
    { origen: 'planilla', documento: 'boleta_pago' },
  ], nat);
  assert.deepEqual(r.rentas, ['1', '5']);
  assert.equal(r.hayRevision, false);
  const r2 = derivarRentas([{ origen: 'servicios', documento: 'rxh' }], nat);
  assert.deepEqual(r2.rentas, ['4']);
  assert.equal(r2.hayRevision, true);
  assert.deepEqual(derivarRentas([], nat).rentas, []);
});

test('clasificarFuente es pura: no modifica sus entradas', () => {
  const f = Object.freeze({ origen: 'servicios', documento: 'rxh', subordinacion: false, tiene_negocio_propio: false });
  assert.doesNotThrow(() => c(f));
});
