import { h, soles } from '../ui.js';
import { cargarAnalisis } from './comun.js';

export async function vistaResumen(ctx) {
  const { perfil, res } = await cargarAnalisis(ctx);
  const r = res.resumen;
  const tarjetas = r.categorias.map((c) => h('div', { class: `card${c.aplica ? '' : ' mut'}` },
    h('h3', null, c.titulo, ' ', h('span', { class: `etq${c.aplica ? '' : ' mal'}` }, c.aplica ? 'aplica' : 'no aplica')),
    c.aplica ? h('div', null,
      h('div', { class: 'grande' }, c.impuesto == null ? 'Sin calcular' : soles(c.impuesto)),
      h('p', { class: 'mut' }, `Ingresos del ${res.ejercicio}: ${soles(c.ingresos)}`),
      h('p', { class: 'mut' }, c.detalle),
      c.pendiente ? h('div', { class: 'alerta aviso' }, 'Faltan datos para calcular: registra tus ingresos de esta categoría.') : null,
      h('a', { class: 'btn sec', href: `#/${c.ruta}` }, 'Ver detalle'))
      : h('p', { class: 'mut' }, 'Tus fuentes de ingreso no incluyen esta categoría. ', h('a', { href: '#/fuentes' }, 'Revisar fuentes'))));
  return h('div', null,
    h('h1', null, `Resumen de impuestos ${res.ejercicio}`),
    h('p', { class: 'mut' }, `${ctx.actual.nombre}. Estimación referencial por categoría con los datos que registraste.`),
    h('div', { class: 'card' }, h('div', { class: 'fila' },
      h('div', null, h('div', { class: 'mut' }, 'Ingresos del año'), h('div', { class: 'grande' }, soles(r.total_ingresos))),
      h('div', null, h('div', { class: 'mut' }, 'Impuesto estimado total'), h('div', { class: 'grande' }, soles(r.total_impuesto)))),
      h('p', { class: 'mut' }, 'La 3ª incluye IGV. La 4ª y 5ª se suman en una sola renta neta de trabajo, por eso aparecen juntas. Si el resultado de trabajo es negativo, es saldo a favor.')),
    h('div', { class: 'grid' }, tarjetas));
}
