import { h, fechaLarga, nombrePeriodo, toast, soles } from '../ui.js';
import { vencimientos, diasHasta, aISO, columnaPorRuc, calendarioDoble, generarICS, avisosVencimiento, librosObligatorios, tieneTerceraCategoria } from '../engine/index.js';
import { cargarAnalisis } from './comun.js';

const ESTADOS = { pendiente: 'Pendiente', presentada: 'Presentada', sin_movimiento: 'Sin movimiento' };

export async function vistaCalendario(ctx) {
  const p = ctx.actual;
  const edita = p.permiso === 'edicion';
  if (!p.ruc || !/^[0-9]{11}$/.test(p.ruc)) return h('div', null, h('h1', null, 'Vencimientos'), h('div', { class: 'alerta' }, 'Agrega tu RUC (11 dígitos) en el ', h('a', { href: '#/perfil' }, 'perfil'), '.'));
  if (ctx.cronograma.provisional) return h('div', null, h('h1', null, `Vencimientos ${ctx.ejercicio}`), h('div', { class: 'alerta aviso' }, h('b', null, 'Cronograma aún no publicado'), `SUNAT todavía no tiene cargado el cronograma de ${ctx.ejercicio}. No mostramos fechas inventadas: cuando se publique, se carga y aparecerá aquí.`));
  const recargar = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
  const hoy = new Date();
  const hoyISO = aISO(hoy);
  const lista = await ctx.repo.listarObligaciones(p.id);
  const obligaciones = Object.fromEntries(lista.map((o) => [o.periodo, o]));
  const { res } = await cargarAnalisis(ctx, hoy);
  const calculoDe = Object.fromEntries(res.calculos.map((c) => [c.periodo, c]));
  const vencs = vencimientos(p.ruc, p.buen_contribuyente, ctx.cronograma);
  const colIdx = columnaPorRuc(p.ruc, p.buen_contribuyente);
  const col = ctx.cronograma.columnas[colIdx];
  const doble = calendarioDoble(vencs, ctx.cronogramaRegistros, colIdx, obligaciones);
  const avisos = avisosVencimiento(vencs, obligaciones, hoyISO);

  const guardar = async (periodo, cambios) => {
    try { await ctx.repo.guardarObligacion(p.id, { periodo, ...cambios }); recargar(); } catch (e) { toast(e.message, true); }
  };
  const fila = (f) => {
    const dias = diasHasta(f.declaracion_vence, hoyISO);
    const c = calculoDe[f.periodo];
    const estado = h('select', { 'aria-label': `Declaración ${f.periodo}`, disabled: !edita, onchange: (e) => guardar(f.periodo, { declaracion: e.target.value, ...(e.target.value === 'sin_movimiento' ? { pagado: true } : {}) }) },
      Object.entries(ESTADOS).map(([k, t]) => h('option', { value: k, selected: f.declaracion === k }, t)));
    const pago = h('input', { type: 'checkbox', checked: f.pagado, disabled: !edita, 'aria-label': `Pagado ${f.periodo}`, onchange: (e) => guardar(f.periodo, { pagado: e.target.checked, monto_pagado: e.target.checked && c ? c.total : 0 }) });
    const reg = h('input', { type: 'checkbox', checked: f.registros_al_dia, disabled: !edita, 'aria-label': `Registros al día ${f.periodo}`, onchange: (e) => guardar(f.periodo, { registros_al_dia: e.target.checked }) });
    const hecho = f.declaracion !== 'pendiente';
    return h('tr', null,
      h('td', null, nombrePeriodo(f.periodo)),
      h('td', null, fechaLarga(f.declaracion_vence), ' ', hecho ? null : h('span', { class: `etq${dias <= 5 ? ' mal' : ''}` }, dias < 0 ? `vencida (${-dias} d)` : dias === 0 ? 'HOY' : `en ${dias} d`)),
      h('td', { class: 'n' }, c ? soles(c.total) : '—'),
      h('td', null, estado), h('td', null, pago),
      h('td', null, f.registros_vence ? fechaLarga(f.registros_vence) : '—'), h('td', null, reg));
  };

  const ics = () => {
    const a = h('a', { href: URL.createObjectURL(new Blob([generarICS(doble)], { type: 'text/calendar' })), download: `ledger-vencimientos-${ctx.ejercicio}.ics` });
    a.click(); URL.revokeObjectURL(a.href);
  };

  let libros = null;
  if (tieneTerceraCategoria(p) && p.regimen_actual) {
    const l = librosObligatorios(p.regimen_actual, res.acum.ingresos, ctx.reglas);
    libros = h('div', { class: 'card' }, h('h2', null, 'Libros que debes llevar'),
      h('p', { class: 'mut' }, `Régimen ${p.regimen_actual}${l.uits != null ? ` · ingresos del año ≈ ${l.uits.toFixed(0)} UIT` : ''} · tramo: ${l.tramo}`),
      l.libros.length ? h('ul', null, l.libros.map((x) => h('li', null, x))) : h('p', null, l.nota),
      l.libros.length && l.nota ? h('p', { class: l.validar ? 'alerta aviso' : 'mut' }, l.nota) : null);
  }

  return h('div', null, h('h1', null, `Obligaciones ${ctx.ejercicio}`),
    h('p', { class: 'mut' }, `Columna del cronograma: ${col === 'BC' ? 'Buenos Contribuyentes' : `último dígito del RUC ${col}`}. Fuentes: ${ctx.cronograma.fuente}${ctx.cronogramaRegistros ? `; ${ctx.cronogramaRegistros.fuente}` : ''}. `, h('a', { href: ctx.cronograma.url, target: '_blank', rel: 'noopener noreferrer' }, 'Ver en SUNAT')),
    avisos.length ? h('div', null, avisos.map((a) => h('div', { class: `alerta ${a.nivel}` }, h('b', null, a.titulo), a.detalle))) : h('div', { class: 'alerta exito' }, 'No tienes declaraciones por vencer en los próximos 5 días ni vencidas pendientes.'),
    h('div', { class: 'card tablaw' },
      h('h2', null, 'Calendario doble: declaración y registros electrónicos'),
      h('p', { class: 'mut' }, 'Marca cada periodo cuando declares y pagues. Un mes "sin movimiento" también se declara (en cero) y deja de avisar. Los registros electrónicos tienen su propio plazo máximo de atraso.'),
      h('table', null, h('thead', null, h('tr', null, ['Periodo', 'Vence declaración', 'A pagar (estimado)', 'Declaración', 'Pagado', 'Registros: máx. atraso', 'Registros al día'].map((t) => h('th', null, t)))),
        h('tbody', null, doble.map(fila)))),
    !ctx.cronogramaRegistros ? h('div', { class: 'alerta aviso' }, 'No hay cronograma de atraso de registros cargado para este ejercicio: no se muestran esas fechas.') : null,
    h('div', { class: 'card' }, h('h2', null, 'Recordatorios en tu calendario o celular'),
      h('p', { class: 'mut' }, 'Descarga un archivo .ics con avisos 5 días, 2 días y el mismo día de cada vencimiento (declaración y registros). Se importa en Google Calendar, Outlook o el calendario del celular y te avisa aunque Ledger esté cerrado. No incluye datos financieros.'),
      h('button', { class: 'sec', onclick: ics }, 'Descargar recordatorios (.ics)')),
    libros);
}
