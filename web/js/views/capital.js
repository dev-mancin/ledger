import { h, soles, alerta, nombrePeriodo } from '../ui.js';
import { cargarAnalisis } from './comun.js';

export async function vistaCapital(ctx) {
  const { perfil, res } = await cargarAnalisis(ctx);
  if (!perfil.rentas.includes('2')) {
    return h('div', null, h('h1', null, '2ª categoría · Capital'),
      h('div', { class: 'alerta' }, 'Tu perfil no tiene rentas de capital. Si recibes intereses, dividendos, regalías, alquilas bienes muebles o vendes inmuebles o acciones, agrégalo en ', h('a', { href: '#/fuentes' }, 'Ingresos'), '.'));
  }
  const s = res.segunda;
  const a = res.acum;
  const t = s.totales;
  const tarjeta = (titulo, valor, nota) => h('div', { class: 'card' }, h('h3', null, titulo), h('div', { class: 'grande' }, valor), nota ? h('p', { class: 'mut' }, nota) : null);

  return h('div', null,
    h('h1', null, '2ª categoría · Rentas de capital'),
    !a.ingresos_2da ? h('div', { class: 'alerta' }, h('b', null, 'Aún no registras rentas de capital'), 'Anota tus intereses, dividendos, regalías, alquileres de bienes muebles o ganancias de capital en ', h('a', { href: '#/registros' }, 'Registros'), '.') : null,
    h('div', { class: 'grid' },
      tarjeta('Rentas de capital del año', soles(a.ingresos_2da), `Intereses ${soles(a.intereses)} · Regalías ${soles(a.regalias)} · Dividendos ${soles(a.dividendos)} · Alquiler de muebles ${soles(a.alquiler_muebles)} · Ganancia de capital ${soles(a.ganancia_capital)}`),
      tarjeta('Impuesto estimado del año', soles(t.impuesto), `Retenciones: ${soles(t.retenciones)} · Por pagar: ${soles(t.a_pagar)}`)),
    h('div', { class: 'card tablaw' }, h('h2', null, 'Mes a mes'),
      s.meses.length ? h('table', null,
        h('thead', null, h('tr', null, h('th', null, 'Mes'), h('th', { class: 'n' }, 'Renta bruta'), h('th', { class: 'n' }, 'Renta neta (−20%)'), h('th', { class: 'n' }, 'Impuesto'), h('th', { class: 'n' }, 'Dividendos (5%)'), h('th', { class: 'n' }, 'Retenciones'), h('th', { class: 'n' }, 'A pagar'))),
        h('tbody', null, s.meses.map((m) => h('tr', null, h('td', null, nombrePeriodo(m.periodo)), h('td', { class: 'n' }, soles(m.base)), h('td', { class: 'n' }, soles(m.neta)), h('td', { class: 'n' }, soles(m.impuesto_renta_neta)), h('td', { class: 'n' }, soles(m.impuesto_dividendos)), h('td', { class: 'n' }, soles(m.retenciones)), h('td', { class: 'n' }, h('b', null, soles(m.total)))))))
        : h('p', { class: 'mut' }, 'Sin meses registrados.')),
    h('div', { class: 'card' }, h('h2', null, 'Cómo se calcula'),
      h('ul', null,
        h('li', null, 'Intereses, regalías, alquiler de bienes muebles y ganancias de capital: se deduce 20% de la renta bruta y se aplica 6.25% sobre la renta neta (5% efectivo). Art. 36 y 52-A de la Ley del Impuesto a la Renta.'),
        h('li', null, 'Dividendos: 5%, sin deducción del 20%. Art. 52-A.'),
        h('li', null, 'En ventas de inmuebles o valores ingresa la ', h('b', null, 'ganancia'), ' (precio menos costo computable), no el precio de venta.')),
      h('div', { class: 'alerta aviso' }, h('b', null, 'No se calcula automáticamente'), 'Exoneraciones por UIT en ganancias de capital, pérdidas de capital, compensaciones y créditos por retenciones de entidades financieras. Su vigencia debe validarse con un contador (estado pendiente en Reglas).')),
    res.alertas.filter((x) => x.codigo.startsWith('segunda')).map(alerta));
}
