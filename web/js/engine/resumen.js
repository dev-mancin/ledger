import { r2, num } from './util.js';
import { calcularPrimera } from './calculo.js';

/**
 * Resumen por categoría para el contribuyente: qué aplica, cuánto ingresó en el año y el impuesto estimado.
 * 4ª y 5ª se presentan juntas porque la ley las suma en una sola renta neta de trabajo (art. 49 y 53 TUO LIR).
 * Es una estimación referencial.
 */
export function resumenCategorias(perfil, res, reglas) {
  const rentas = new Set(perfil.rentas || []);
  const acum = res.acum;
  const base = (id, titulo, aplica, ruta) => ({ id, titulo, aplica, ruta, ingresos: 0, impuesto: null, detalle: '', pendiente: false });
  const out = [];

  const c1 = base('1', '1ª categoría · Alquiler de predios', rentas.has('1'), 'trabajo');
  if (c1.aplica) {
    c1.ingresos = acum.alquileres_1ra;
    c1.impuesto = calcularPrimera(acum.alquileres_1ra, reglas);
    c1.detalle = '5% efectivo sobre la renta bruta (20% de deducción y 6.25% sobre la renta neta).';
    c1.pendiente = !acum.alquileres_1ra;
  }
  out.push(c1);

  const c2 = base('2', '2ª categoría · Capital', rentas.has('2'), 'capital');
  if (c2.aplica) {
    c2.ingresos = acum.ingresos_2da;
    c2.impuesto = res.segunda ? res.segunda.totales.impuesto : 0;
    c2.detalle = 'Intereses, regalías y alquiler de muebles: 5% efectivo. Dividendos: 5%. Se restan las retenciones que te hicieron.';
    c2.pendiente = !acum.ingresos_2da;
  }
  out.push(c2);

  const c3 = base('3', '3ª categoría · Negocio', rentas.has('3'), 'inicio');
  if (c3.aplica) {
    c3.ingresos = acum.ingresos;
    c3.impuesto = r2((res.calculos || []).reduce((t, m) => t + num(m.total), 0));
    c3.detalle = perfil.regimen_actual ? 'Suma de IGV y renta de los meses registrados, según tu régimen.' : 'Define tu régimen actual en el perfil para calcular.';
    c3.pendiente = !acum.ingresos || !perfil.regimen_actual;
  }
  out.push(c3);

  const c45 = base('4-5', '4ª y 5ª categoría · Trabajo', rentas.has('4') || rentas.has('5'), 'trabajo');
  if (c45.aplica) {
    c45.ingresos = r2(acum.ingresos_4ta + acum.ingresos_5ta);
    c45.impuesto = res.trabajo ? res.trabajo.saldo : null;
    c45.detalle = 'Impuesto anual estimado sobre la renta neta de trabajo (4ª y 5ª se suman), menos retenciones. Si es negativo, tendrías saldo a favor.';
    c45.pendiente = !c45.ingresos;
  }
  out.push(c45);

  const aplican = out.filter((x) => x.aplica && x.impuesto != null);
  return {
    categorias: out,
    total_ingresos: r2(aplican.reduce((t, x) => t + x.ingresos, 0)),
    total_impuesto: r2(aplican.reduce((t, x) => t + x.impuesto, 0)),
  };
}
