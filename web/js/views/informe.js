import { h, campo, soles, toast, nombrePeriodo, MESES } from '../ui.js';
import { resumenMensual, aCSV, resumenCompras } from '../engine/index.js';
import { exportarInformeXlsx, descargar, TIPO_XLSX } from '../engine/plantilla.js';
import { cargarAnalisis, cargarGestion } from './comun.js';
import { graficoBarras, graficoComposicion } from './graficos.js';

export async function vistaInforme(ctx) {
  const p = ctx.actual;
  const { registros, res } = await cargarAnalisis(ctx);
  const { obligaciones } = await cargarGestion(ctx);
  const compras = await ctx.repo.listarCompras(p.id);
  const periodos = res.acum.registros.map((r) => r.periodo);
  const sel = new URLSearchParams(location.hash.split('?')[1] || '').get('mes') || periodos[periodos.length - 1] || null;
  const selector = h('select', { 'aria-label': 'Mes del informe', onchange: (e) => { location.hash = `#/informe?mes=${e.target.value}`; } },
    [...registros].reverse().map((r) => h('option', { value: r.periodo, selected: r.periodo === sel }, nombrePeriodo(r.periodo))));

  // ---- Gráficos del ejercicio ----
  const mesesAnio = Array.from({ length: 12 }, (_, i) => `${ctx.ejercicio}-${String(i + 1).padStart(2, '0')}`);
  const porP = Object.fromEntries(res.acum.registros.map((r) => [r.periodo, r]));
  const calc = Object.fromEntries(res.calculos.map((c) => [c.periodo, c]));
  const cats = MESES.map((m) => m.slice(0, 3));
  const graficos = h('div', { class: 'card' }, h('h2', null, `Gráficos ${ctx.ejercicio}`),
    h('h3', null, 'Ventas y compras por mes'),
    graficoBarras(cats, [{ nombre: 'Ventas', clase: 'g-a', valores: mesesAnio.map((m) => Number((porP[m] || {}).ingresos) || 0) }, { nombre: 'Compras', clase: 'g-b', valores: mesesAnio.map((m) => Number((porP[m] || {}).compras) || 0) }], { titulo: 'Ventas y compras por mes' }),
    res.calculos.length ? [h('h3', null, 'Impuesto estimado por mes'), graficoBarras(cats, [{ nombre: 'A pagar', clase: 'g-d', valores: mesesAnio.map((m) => (calc[m] || {}).total || 0) }], { titulo: 'Impuesto estimado por mes' })] : null,
    res.resumen.total_ingresos > 0 ? [h('h3', null, 'Ingresos por categoría'), graficoComposicion(res.resumen.categorias.filter((c) => c.aplica && c.ingresos > 0).map((c, i) => ({ nombre: c.titulo, valor: c.ingresos, clase: ['g-a', 'g-b', 'g-c', 'g-d'][i % 4] })), { titulo: 'Ingresos por categoría' })] : null);

  if (!sel) return h('div', null, h('h1', null, 'Informe mensual'), h('div', { class: 'alerta' }, 'Registra al menos un mes para generar el informe.'), graficos);

  // ---- Resumen del mes ----
  const reg = registros.find((r) => r.periodo === sel);
  const doc = resumenMensual({ perfil: p, periodo: sel, registro: reg, calculo: calc[sel], obligacion: obligaciones[sel], compras: compras.filter((c) => c.periodo.slice(0, 7) === sel), reglas: ctx.reglas });
  const csv = () => {
    const a = h('a', { href: URL.createObjectURL(new Blob([aCSV(doc.filas)], { type: 'text/csv;charset=utf-8' })), download: `ledger-resumen-${sel}.csv` });
    a.click(); URL.revokeObjectURL(a.href);
  };
  const xlsx = () => descargar(exportarInformeXlsx({ titulo: p.nombre + ' · ' + nombrePeriodo(sel), subtitulo: 'Resumen mensual referencial', filas: doc.filas, advertencias: doc.advertencias || [] }), 'ledger-resumen-' + sel + '.xlsx', TIPO_XLSX);
  const rc = compras.filter((c) => c.periodo.slice(0, 7) === sel).length ? resumenCompras(compras.filter((c) => c.periodo.slice(0, 7) === sel), ctx.reglas) : null;
  return h('div', null, h('h1', null, 'Informe mensual'),
    h('div', { class: 'fila sinimp' }, campo('Mes', selector), h('button', { onclick: () => window.print() }, 'Imprimir o guardar PDF'), h('button', { class: 'sec', onclick: xlsx }, 'Descargar Excel'), h('button', { class: 'sec', onclick: csv }, 'CSV')),
    h('div', { class: 'card' }, h('h2', null, `${p.nombre} · ${nombrePeriodo(sel)}`),
      h('div', { class: 'tablaw' }, h('table', null, h('tbody', null, doc.filas.map(([k, v]) => h('tr', null, h('th', { scope: 'row' }, k), h('td', { class: 'n' }, typeof v === 'number' ? soles(v) : String(v ?? ''))))))),
      doc.advertencias.map((a) => h('p', { class: 'mut nota' }, a)),
      rc ? h('p', { class: 'mut' }, `Compras revisadas: ${rc.filas.length} comprobantes.`) : null,
      h('p', { class: 'mut' }, 'Estimación referencial generada por Ledger. Verifica con tu contador y en SUNAT antes de declarar.')),
    graficos);
}
