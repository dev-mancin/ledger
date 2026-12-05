import { h, soles, alerta, campo } from '../ui.js';
import { estimarRentaTrabajo } from '../engine/index.js';
import { cargarAnalisis } from './comun.js';

export async function vistaTrabajo(ctx) {
  const { perfil, res } = await cargarAnalisis(ctx);
  const r = perfil.rentas;
  const partes = [h('h1', null, 'Rentas de 4ª, 5ª y 1ª categoría')];
  if (!r.some((x) => ['1', '4', '5'].includes(x))) partes.push(h('div', { class: 'alerta' }, 'Marca 1ª, 4ª o 5ª en tu ', h('a', { href: '#/perfil' }, 'perfil'), ' para ver esta sección.'));

  if (r.includes('4') || r.includes('5')) {
    const t = res.trabajo;
    const salida = h('div');
    const pintar = (x) => salida.replaceChildren(
      h('div', { class: 'grid' },
        h('div', { class: 'card' }, h('h3', null, 'Renta neta de trabajo'), h('div', { class: 'grande' }, soles(x.neta)), h('p', { class: 'mut' }, `Bruta ${soles(x.bruta)} − deducción 20% ${soles(x.ded20)} − 7 UIT ${soles(x.dedFija)} − adicionales ${soles(x.dedAdic)}`)),
        h('div', { class: 'card' }, h('h3', null, 'Impuesto anual estimado'), h('div', { class: 'grande' }, soles(x.impuesto)), h('p', { class: 'mut' }, `Créditos (retenciones y pagos a cuenta): ${soles(x.creditos)}`)),
        h('div', { class: 'card' }, h('h3', null, x.a_favor > 0 ? 'Saldo a favor' : 'Saldo a pagar'), h('div', { class: 'grande' }, soles(x.a_favor > 0 ? x.a_favor : x.a_pagar)))));
    pintar(t);
    const i4 = h('input', { type: 'number', min: 0, step: '0.01', value: Math.round(res.acum.proy_ingresos_4ta || res.acum.ingresos_4ta || 0) });
    const i5 = h('input', { type: 'number', min: 0, step: '0.01', value: Math.round(res.acum.proy_ingresos_5ta || res.acum.ingresos_5ta || 0) });
    const rt = h('input', { type: 'number', min: 0, step: '0.01', value: res.acum.retenciones_4ta || 0 });
    const da = h('input', { type: 'number', min: 0, step: '0.01', value: 0 });
    const recalcular = () => pintar(estimarRentaTrabajo({ ingresos_4ta: Number(i4.value) || 0, ingresos_5ta: Number(i5.value) || 0, retenciones_4ta: Number(rt.value) || 0, deducciones_adicionales: Number(da.value) || 0 }, ctx.reglas));
    [i4, i5, rt, da].forEach((x) => x.addEventListener('input', recalcular));
    partes.push(h('div', { class: 'card' }, h('h2', null, 'Estimación anual (art. 53 LIR)'),
      h('p', { class: 'mut' }, 'Parte de tu proyección anual; puedes cambiar los valores para simular. Referencial: no reemplaza tu declaración anual.'),
      h('div', { class: 'grid2' }, campo('Ingresos 4ª del año', i4), campo('Ingresos 5ª del año', i5), campo('Retenciones 4ª', rt), campo('Deducciones adicionales (hasta 3 UIT)', da, 'Alquileres, honorarios profesionales, EsSalud hogar…')), salida));
    if (r.includes('4') && res.suspension) {
      const s = res.suspension;
      partes.push(h('div', { class: 'card' }, h('h2', null, 'Suspensión de retenciones de 4ª'),
        h('p', null, s.puede_solicitar ? 'Con tus datos, podrías solicitar la suspensión de retenciones y pagos a cuenta.' : 'Con tus datos, no cumples el tope para solicitar la suspensión.'),
        h('p', { class: 'mut' }, `Tope mensual ${soles(s.limite_mensual)} (tu mayor mes: ${soles(s.max_mensual)}) · Tope anual ${soles(s.limite_anual)} (proyección: ${soles(s.proyeccion_anual)}). Se solicita en SUNAT Operaciones en Línea.`)));
    }
  }
  if (r.includes('1')) {
    const alq = res.acum.alquileres_1ra;
    partes.push(h('div', { class: 'card' }, h('h2', null, '1ª categoría – alquileres'),
      h('p', null, `Alquileres del año: ${soles(alq)} · Impuesto estimado (5% de la renta bruta): `, h('b', null, soles(res.primera))),
      h('p', { class: 'mut' }, 'Se declara y paga cada mes. Si el inquilino es empresa, puede retenerte el impuesto. Verifica la regla en la matriz de reglas.')));
  }
  partes.push(res.alertas.filter((a) => a.codigo.startsWith('suspension')).map(alerta));
  return h('div', null, partes);
}
