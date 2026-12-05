import { h, soles, alerta } from '../ui.js';
import { NOMBRES_REGIMEN, ORDEN_REGIMENES, cuandoPuedeCambiar, TEXTO_CAMBIO, tieneTerceraCategoria } from '../engine/index.js';
import { cargarAnalisis } from './comun.js';

export async function vistaSimulador(ctx) {
  const { perfil, res } = await cargarAnalisis(ctx);
  if (!tieneTerceraCategoria(perfil)) return h('div', null, h('h1', null, 'Régimen'), h('div', { class: 'alerta' }, 'Esta comparación aplica a rentas de 3ª categoría (negocio). Marca "3ª" en tu ', h('a', { href: '#/perfil' }, 'perfil'), ' si tienes un negocio.'));
  const c = res.comparacion;
  const actual = perfil.regimen_actual;
  return h('div', null,
    h('h1', null, 'Comparar regímenes'),
    h('p', { class: 'mut' }, `Con una proyección de ${soles(c.ingresos_anuales)} de ingresos al año y una renta neta estimada de ${soles(c.renta_neta_estimada)}.`),
    c.opciones.length ? h('div', { class: 'card tablaw' }, h('table', null,
      h('thead', null, h('tr', null, h('th', null, 'Régimen'), h('th', { class: 'n' }, 'Renta anual estimada'), h('th', null, 'Cómo se estimó'), h('th', null, 'Cambio'))),
      h('tbody', null, c.opciones.map((o) => h('tr', null,
        h('td', null, h('b', null, NOMBRES_REGIMEN[o.regimen]), o.regimen === c.recomendado ? h('span', { class: 'etq' }, ' más económico') : null, o.regimen === actual ? h('span', { class: 'etq' }, ' actual') : null),
        h('td', { class: 'n' }, soles(o.costo_anual)), h('td', { class: 'mut' }, o.supuesto),
        h('td', { class: 'mut' }, actual ? TEXTO_CAMBIO[cuandoPuedeCambiar(actual, o.regimen)] : '—')))))) : h('div', { class: 'alerta aviso' }, 'No hay regímenes elegibles con los datos actuales. Revisa tu perfil.'),
    h('p', { class: 'mut' }, 'No incluye IGV (se traslada al cliente) ni costos de cumplimiento (libros, comprobantes electrónicos). Es una estimación, no una regla legal.'),
    h('h2', null, 'Requisitos por régimen'),
    h('div', { class: 'grid' }, ORDEN_REGIMENES.map((r) => {
      const e = res.elegib[r];
      return h('div', { class: 'card' }, h('h3', null, NOMBRES_REGIMEN[r], ' ', h('span', { class: `etq${e.elegible ? '' : ' mal'}` }, e.elegible ? 'puedes acogerte' : 'no cumples')),
        e.motivos.length ? h('ul', null, e.motivos.map((m) => h('li', null, m.texto, m.fuente ? h('span', { class: 'mut' }, ` (${m.fuente})`) : null))) : h('p', { class: 'mut' }, 'Sin observaciones.'));
    })),
    res.alertas.filter((a) => ['ventana_enero', 'regimen_no_corresponde'].includes(a.codigo)).map(alerta));
}
