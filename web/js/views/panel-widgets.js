// Catálogo de widgets del panel: metadatos, métricas de los gráficos y el contenido de cada widget.
import { h, soles, alerta, alertasAgrupadas, medidor, nombrePeriodo, fechaLarga, MESES } from '../ui.js';
import { NOMBRES_REGIMEN, cajaYReserva, detectarInconsistencias, resumenCompras, diasHasta, aISO, tieneTerceraCategoria } from '../engine/index.js';

/** Orden por defecto: visibles y guardados en la bandeja. span = ancho en columnas de 12. */
export const WIDGETS = {
  'kpi-impuesto': { titulo: 'Impuesto del último mes', icono: 'receipt', spans: '3,4,6', span: 3 },
  'kpi-ingresos': { titulo: 'Ingresos del año', icono: 'trending-up', spans: '3,4,6', span: 3 },
  'kpi-caja': { titulo: 'Caja disponible real', icono: 'wallet', spans: '3,4,6', span: 3 },
  'kpi-proximo': { titulo: 'Próximo vencimiento', icono: 'calendar', spans: '3,4,6', span: 3 },
  'kpi-regimen': { titulo: 'Régimen actual', icono: 'tag', spans: '3,4,6', span: 3 },
  'grafico-1': { titulo: 'Gráfico 1', icono: 'bar-chart', spans: '4,6,8,12', span: 8, chart: true },
  'grafico-2': { titulo: 'Gráfico 2', icono: 'bar-chart', spans: '4,6,8,12', span: 6, chart: true },
  avisos: { titulo: 'Avisos de vencimiento', icono: 'clock', spans: '4,6,8,12', span: 4 },
  pendientes: { titulo: 'Declaraciones pendientes', icono: 'folder', spans: '4,6,8,12', span: 6 },
  alertas: { titulo: 'Alertas', icono: 'alert-triangle', spans: '4,6,8,12', span: 6 },
  limites: { titulo: 'Límites de tu régimen', icono: 'ruler', spans: '4,6,8,12', span: 6 },
  categorias: { titulo: 'Resumen por categoría', icono: 'calculator', spans: '4,6,8,12', span: 6 },
  compras: { titulo: 'Compras por revisar', icono: 'cart', spans: '4,6,8,12', span: 4 },
  inconsistencias: { titulo: 'Inconsistencias', icono: 'search', spans: '4,6,8,12', span: 6 },
  accesos: { titulo: 'Accesos rápidos', icono: 'zap', spans: '6,8,12', span: 12 },
};
export const VISIBLES = ['kpi-impuesto', 'kpi-ingresos', 'kpi-caja', 'kpi-proximo', 'grafico-1', 'avisos', 'pendientes', 'alertas', 'limites', 'accesos'];
export const GRAFICOS_DEFECTO = { 'grafico-1': { tipo: 'bar', metrica: 'ventas_compras' }, 'grafico-2': { tipo: 'doughnut', metrica: 'categorias' } };
export const TIPOS = [{ id: 'bar', texto: 'Barras' }, { id: 'barh', texto: 'Barras horizontales' }, { id: 'line', texto: 'Líneas' }, { id: 'doughnut', texto: 'Circular' }];

/** Métricas elegibles para los gráficos. multi = varias series (no sirven para el circular). */
export function construirMetricas({ res, ejercicio }) {
  const meses = Array.from({ length: 12 }, (_, i) => `${ejercicio}-${String(i + 1).padStart(2, '0')}`);
  const cats = MESES.map((m) => m.slice(0, 3));
  const reg = Object.fromEntries(res.acum.registros.map((r) => [r.periodo, r]));
  const cal = Object.fromEntries(res.calculos.map((c) => [c.periodo, c]));
  const serie = (nombre, f) => ({ nombre, datos: meses.map((m) => Number(f(m)) || 0) });
  const nota = `Ejercicio ${ejercicio}`;
  const m = {
    ventas_compras: { titulo: 'Ventas y compras por mes', nota: `${nota}, sin IGV`, formato: 'money', multi: true, labels: cats, series: [serie('Ventas', (p) => (reg[p] || {}).ingresos), serie('Compras', (p) => (reg[p] || {}).compras)] },
    ventas: { titulo: 'Ventas por mes', nota: `${nota}, sin IGV`, formato: 'money', multi: false, labels: cats, series: [serie('Ventas', (p) => (reg[p] || {}).ingresos)] },
    compras: { titulo: 'Compras por mes', nota: `${nota}, sin IGV`, formato: 'money', multi: false, labels: cats, series: [serie('Compras', (p) => (reg[p] || {}).compras)] },
    impuesto_mes: { titulo: 'Impuesto estimado por mes', nota: `${nota}, IGV + renta del régimen`, formato: 'money', multi: false, labels: cats, series: [serie('A pagar', (p) => (cal[p] || {}).total)] },
    igv_mes: { titulo: 'IGV a pagar por mes', nota: `${nota}, después de crédito y retenciones`, formato: 'money', multi: false, labels: cats, series: [serie('IGV', (p) => ((cal[p] || {}).igv || {}).a_pagar)] },
    igv_comparado: { titulo: 'IGV de ventas y de compras', nota: nota, formato: 'money', multi: true, labels: cats, series: [serie('IGV ventas', (p) => ((cal[p] || {}).igv || {}).ventas), serie('IGV compras', (p) => ((cal[p] || {}).igv || {}).compras)] },
  };
  const c = res.resumen.categorias.filter((x) => x.aplica && x.ingresos > 0);
  m.categorias = { titulo: 'Ingresos por categoría', nota, formato: 'money', multi: false, labels: c.map((x) => x.titulo), series: [{ nombre: 'Ingresos', datos: c.map((x) => x.ingresos) }] };
  return m;
}

const lista = (items, vacio) => (items.length ? items : [h('p', { class: 'mut' }, vacio)]);

/**
 * Devuelve { [id]: Node } con el cuerpo de cada widget (sin cabecera de edición).
 * datos: { ctx, res, perfil, registros, obligaciones, vencs, avisos, compras, hoy }
 */
export function cuerpos(d) {
  const { ctx, res, perfil, obligaciones, vencs, avisos, compras, hoy } = d;
  const negocio = tieneTerceraCategoria(perfil);
  const hoyISO = aISO(hoy);
  const ult = res.calculos[res.calculos.length - 1];
  const caja = cajaYReserva({ saldo_caja: perfil.saldo_caja, detracciones_depositadas: res.acum.detracciones_depositadas, detracciones_usadas: res.acum.detracciones_usadas, calculos: res.calculos, obligaciones });
  const pendientes = vencs.filter((v) => { const o = obligaciones[v.periodo] || {}; return !(o.declaracion === 'presentada' || o.declaracion === 'sin_movimiento') && v.periodo <= `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`; });
  const siguiente = vencs.find((v) => v.vence >= hoyISO && !['presentada', 'sin_movimiento'].includes((obligaciones[v.periodo] || {}).declaracion));
  const kpi = (valor, sub, href) => h('div', null, h('div', { class: 'kpi-valor' }, valor), h('div', { class: 'kpi-sub' }, sub), href ? h('a', { href }, 'Ver detalle') : null);
  const mesCompras = compras.filter((c) => c.periodo.slice(0, 7) === (res.acum.ultimo_periodo || ''));
  const rc = mesCompras.length ? resumenCompras(mesCompras, ctx.reglas) : null;
  const inc = detectarInconsistencias({ perfil, registros: d.registros, comprasDetalle: compras, obligaciones, calculos: res.calculos, reglas: ctx.reglas, hoy });

  return {
    'kpi-impuesto': kpi(ult ? soles(ult.total) : 'Sin calcular', ult ? `${nombrePeriodo(ult.periodo)} · estimado` : negocio ? 'Registra tus ventas' : 'Sin 3ª categoría', '#/caja'),
    'kpi-ingresos': kpi(soles(res.resumen.total_ingresos), `Ejercicio ${res.ejercicio} · impuesto estimado ${soles(res.resumen.total_impuesto)}`, '#/resumen'),
    'kpi-caja': kpi(negocio ? soles(caja.disponible) : '—', negocio ? `Caja ${soles(caja.caja)} · reservado ${soles(caja.reserva_en_caja)}` : 'Solo para negocios', '#/caja'),
    'kpi-proximo': kpi(siguiente ? fechaLarga(siguiente.vence) : '—', siguiente ? `Declarar ${nombrePeriodo(siguiente.periodo)} · en ${diasHasta(siguiente.vence, hoyISO)} días` : perfil.ruc ? 'Sin vencimientos pendientes' : 'Agrega tu RUC en el perfil', '#/calendario'),
    'kpi-regimen': kpi(perfil.regimen_actual ? NOMBRES_REGIMEN[perfil.regimen_actual] : 'Sin definir', res.comparacion.recomendado ? `Más económico estimado: ${NOMBRES_REGIMEN[res.comparacion.recomendado]}` : 'Compara en Régimen 3ª', '#/simulador'),
    avisos: h('div', null, ...lista(alertasAgrupadas(avisos), 'Sin vencimientos en los próximos 5 días ni atrasados.'), h('a', { href: '#/calendario' }, 'Marcar declaraciones y pagos')),
    pendientes: h('div', null, ...lista(pendientes.slice(-6).reverse().map((v) => h('p', null, h('b', null, nombrePeriodo(v.periodo)), ` · vence ${fechaLarga(v.vence)}`)), 'Todo declarado hasta el mes pasado.')),
    alertas: h('div', null, ...lista(res.alertas.slice(0, 4).map(alerta), 'Sin alertas por ahora.'), res.alertas.length > 4 ? h('a', { href: '#/inicio' }, `Ver las ${res.alertas.length} alertas`) : null),
    limites: h('div', null, ...lista(res.medidores.map(medidor), 'Los límites aparecen cuando defines tu régimen en el perfil.')),
    categorias: h('div', null, ...lista(res.resumen.categorias.filter((c) => c.aplica).map((c) => h('p', null, h('b', null, c.titulo), ': ', c.impuesto == null ? 'sin calcular' : soles(c.impuesto), h('span', { class: 'mut' }, ` · ingresos ${soles(c.ingresos)}`))), 'Define tus fuentes de ingreso.'), h('a', { href: '#/resumen' }, 'Ver resumen completo')),
    compras: h('div', null, rc ? h('div', null, h('p', null, 'IGV usable: ', h('b', null, soles(rc.igv_credito))), h('p', null, 'Por revisar: ', h('b', null, soles(rc.igv_revisar))), h('p', null, 'Sin derecho: ', h('b', null, soles(rc.igv_perdido)))) : h('p', { class: 'mut' }, 'Sin comprobantes cargados en el último mes.'), h('a', { href: '#/compras' }, 'Abrir validador')),
    inconsistencias: h('div', null, ...lista(inc.slice(0, 4).map(alerta), 'No se detectaron inconsistencias.'), h('a', { href: '#/caja' }, 'Ver todas')),
    accesos: h('div', { class: 'fila' }, ...[['#/registros', 'Registrar un mes'], ['#/compras', 'Validar compras'], ['#/calendario', 'Obligaciones'], ['#/caja', 'Caja e IGV'], ['#/informe', 'Informe mensual'], ['#/fuentes', 'Fuentes de ingreso']].map(([href, t]) => h('a', { class: 'btn sec', href }, t))),
  };
}
