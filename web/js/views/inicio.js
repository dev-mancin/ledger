import { h, soles, alerta, alertasAgrupadas, medidor, fechaLarga, nombrePeriodo } from '../ui.js';
import { NOMBRES_REGIMEN, vencimientos, proximos, diasHasta, aISO, tieneTerceraCategoria } from '../engine/index.js';
import { cargarAnalisis, vencimientosOficiales, cargarGestion } from './comun.js';

export async function vistaInicio(ctx) {
  const { perfil, registros, res } = await cargarAnalisis(ctx);
  const hoy = new Date();
  const hoyISO = aISO(hoy);
  const negocio = tieneTerceraCategoria(perfil);
  const fuentes = await ctx.repo.listarFuentes(ctx.actual.id);
  const ult = res.calculos[res.calculos.length - 1];
  const { avisos } = await cargarGestion(ctx, hoy);

  const tarjetas = [];
  if (negocio) {
    tarjetas.push(h('div', { class: 'card' }, h('h3', null, 'Régimen actual'),
      h('div', { class: 'grande' }, perfil.regimen_actual ? NOMBRES_REGIMEN[perfil.regimen_actual] : 'Sin definir'),
      res.comparacion.recomendado ? h('p', { class: 'mut' }, 'Más económico estimado: ', h('b', null, NOMBRES_REGIMEN[res.comparacion.recomendado]), ' · ', h('a', { href: '#/simulador' }, 'ver comparación')) : h('p', { class: 'mut' }, 'Registra tus ventas para comparar regímenes.')));
    if (ult) {
      tarjetas.push(h('div', { class: 'card' }, h('h3', null, `A pagar – ${nombrePeriodo(ult.periodo)}`), h('div', { class: 'grande' }, soles(ult.total)),
        h('ul', null, ult.conceptos.map((c) => h('li', null, `${c.texto}: ${soles(c.monto)}`))),
        ult.advertencias.map((a) => h('p', { class: 'mut nota' }, a))));
    }
  }
  if (perfil.ruc && /^[0-9]{11}$/.test(perfil.ruc)) {
    const venc = proximos(await vencimientosOficiales(ctx, perfil.ruc, perfil.buen_contribuyente, hoy), hoyISO, 3);
    tarjetas.push(h('div', { class: 'card' }, h('h3', null, 'Próximos vencimientos'), venc.length
      ? h('ul', null, venc.map((v) => h('li', null, `Periodo ${nombrePeriodo(v.periodo)}: `, h('b', null, fechaLarga(v.vence)), ` (en ${diasHasta(v.vence, hoyISO)} días)`)))
      : h('p', { class: 'mut' }, 'El cronograma cargado no tiene más fechas futuras.'), h('a', { href: '#/calendario' }, 'Ver calendario completo')));
  } else {
    tarjetas.push(h('div', { class: 'card' }, h('h3', null, 'Vencimientos'), h('p', null, 'Agrega tu RUC en el ', h('a', { href: '#/perfil' }, 'perfil'), ' para ver tus fechas.')));
  }

  return h('div', null,
    h('h1', null, ctx.actual.nombre),
    h('p', null, h('a', { class: 'btn sec', href: '#/resumen' }, 'Ver resumen de impuestos por categoría')),
    !fuentes.length && perfil.tipo_persona !== 'juridica' && h('div', { class: 'alerta' }, h('b', null, 'Cuéntanos de dónde vienen tus ingresos'), 'Con eso Ledger deduce tus rentas (1ª a 5ª). ', h('a', { href: '#/fuentes' }, 'Agregar fuentes de ingreso')),
    !registros.length && h('div', { class: 'alerta' }, h('b', null, 'Aún no hay registros'), 'Registra tus ventas y compras mensuales (o impórtalas de un archivo) para ver cálculos y alertas. ', h('a', { href: '#/registros' }, 'Ir a registros')),
    h('div', { class: 'grid' }, tarjetas),
    avisos.length ? h('div', null, h('h2', null, 'Avisos de vencimiento'), alertasAgrupadas(avisos), h('a', { href: '#/calendario' }, 'Marcar declaraciones y pagos')) : null,
    res.alertas.length ? h('div', null, h('h2', null, 'Alertas'), res.alertas.map(alerta)) : null,
    res.medidores.length ? h('div', { class: 'card' }, h('h2', null, 'Límites de tu régimen'), res.medidores.map(medidor)) : null);
}
