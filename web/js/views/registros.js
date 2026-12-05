import { h, campo, soles, toast, nombrePeriodo } from '../ui.js';
import { cargarAnalisis } from './comun.js';
import { aISO } from '../engine/index.js';

const COLS = ['ingresos', 'compras', 'igv_ventas', 'igv_compras', 'gastos', 'ingresos_4ta', 'retenciones_4ta', 'ingresos_5ta', 'alquileres_1ra', 'intereses', 'regalias', 'dividendos', 'alquiler_muebles', 'ganancia_capital', 'retenciones_2da', 'retenciones_igv', 'percepciones_igv', 'detracciones_depositadas', 'detracciones_usadas'];
const NOMBRE = { ingresos: 'Ventas netas (sin IGV)', compras: 'Compras netas (sin IGV)', igv_ventas: 'IGV de ventas', igv_compras: 'IGV de compras', gastos: 'Gastos deducibles', ingresos_4ta: 'Ingresos 4ª (honorarios)', retenciones_4ta: 'Retenciones 4ª', ingresos_5ta: 'Ingresos 5ª (planilla)', alquileres_1ra: 'Alquileres 1ª', intereses: 'Intereses 2ª', regalias: 'Regalías 2ª', dividendos: 'Dividendos 2ª', alquiler_muebles: 'Alquiler de bienes muebles 2ª', ganancia_capital: 'Ganancia de capital 2ª (venta de inmuebles o valores)', retenciones_2da: 'Retenciones que te hicieron 2ª', retenciones_igv: 'IGV que te retuvieron (clientes agentes)', percepciones_igv: 'IGV percibido en tus compras', detracciones_depositadas: 'Detracciones depositadas a tu cuenta (Banco de la Nación)', detracciones_usadas: 'Detracciones que usaste para pagar tributos' };
const CORTO = { ingresos: 'Ventas', compras: 'Compras', igv_ventas: 'IGV ventas', igv_compras: 'IGV compras', gastos: 'Gastos', ingresos_4ta: 'Ingresos 4ª', retenciones_4ta: 'Retenciones 4ª', ingresos_5ta: 'Ingresos 5ª', alquileres_1ra: 'Alquileres 1ª', intereses: 'Intereses', regalias: 'Regalías', dividendos: 'Dividendos', alquiler_muebles: 'Alq. muebles', ganancia_capital: 'Ganancia capital', retenciones_2da: 'Retenciones 2ª', retenciones_igv: 'Ret. IGV', percepciones_igv: 'Percep. IGV', detracciones_depositadas: 'Detr. depositadas', detracciones_usadas: 'Detr. usadas' };
const MAX_FILAS = 600;

function parsearCSV(texto) {
  const lineas = texto.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (lineas.length < 2) throw new Error('El archivo está vacío o solo tiene encabezados.');
  if (lineas.length > MAX_FILAS + 1) throw new Error(`Máximo ${MAX_FILAS} filas por archivo.`);
  const sep = lineas[0].includes(';') ? ';' : ',';
  const enc = lineas[0].split(sep).map((x) => x.trim().toLowerCase());
  if (!enc.includes('periodo')) throw new Error('Falta la columna "periodo" (formato AAAA-MM).');
  const out = [];
  lineas.slice(1).forEach((l, i) => {
    const c = l.split(sep).map((x) => x.trim());
    const f = { origen: 'csv' };
    enc.forEach((k, j) => {
      if (k === 'periodo') f.periodo = c[j];
      else if (COLS.includes(k)) {
        if (c[j] === '' || c[j] == null) { f[k] = (k === 'igv_ventas' || k === 'igv_compras') ? null : 0; return; }
        const n = Number(String(c[j]).replace(/,/g, '.'));
        if (!Number.isFinite(n) || n < 0 || n >= 1e11) throw new Error(`Fila ${i + 2}: valor inválido en "${k}".`);
        f[k] = n;
      }
    });
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(f.periodo || '')) throw new Error(`Fila ${i + 2}: periodo inválido "${f.periodo}" (use AAAA-MM).`);
    for (const k of COLS) if (f[k] === undefined) f[k] = (k === 'igv_ventas' || k === 'igv_compras') ? null : 0;
    out.push(f);
  });
  return out;
}

export async function vistaRegistros(ctx) {
  const { perfil, registros } = await cargarAnalisis(ctx);
  const edita = ctx.actual.permiso === 'edicion';
  const rentas = perfil.rentas;
  const visibles = COLS.filter((c) => {
    if (['ingresos', 'compras', 'igv_ventas', 'igv_compras', 'gastos', 'retenciones_igv', 'percepciones_igv', 'detracciones_depositadas', 'detracciones_usadas'].includes(c)) return rentas.includes('3') || rentas.length === 0;
    if (c === 'ingresos_4ta' || c === 'retenciones_4ta') return rentas.includes('4');
    if (c === 'ingresos_5ta') return rentas.includes('5');
    if (c === 'alquileres_1ra') return rentas.includes('1');
    return rentas.includes('2');
  });
  const mesDef = aISO(new Date()).slice(0, 7);
  const periodo = h('input', { type: 'month', required: true, value: mesDef, max: `${new Date().getFullYear() + 1}-12` });
  const campos = Object.fromEntries(visibles.map((c) => [c, h('input', { type: 'number', min: 0, max: 99999999999, step: '0.01', 'aria-label': NOMBRE[c], value: '' })]));
  const recargar = () => window.dispatchEvent(new HashChangeEvent('hashchange'));

  const form = h('form', { class: 'card', onsubmit: async (e) => {
    e.preventDefault();
    const r = { periodo: periodo.value, origen: 'manual' };
    for (const c of COLS) {
      const v = campos[c] ? campos[c].value : '';
      r[c] = v === '' ? ((c === 'igv_ventas' || c === 'igv_compras') ? null : 0) : Number(v);
    }
    try { await ctx.repo.guardarRegistros(ctx.actual.id, [r]); toast('Registro guardado.'); recargar(); } catch (err) { toast(err.message, true); }
  } },
    h('h2', null, 'Agregar o corregir un mes'),
    h('p', { class: 'mut' }, 'Si ya existe el mes, se reemplaza. Deja el IGV vacío para que se estime al 18%.'),
    h('div', { class: 'grid2' }, campo('Mes', periodo), visibles.map((c) => campo(NOMBRE[c], campos[c]))),
    h('button', { type: 'submit' }, 'Guardar mes'));

  const archivo = h('input', { type: 'file', accept: '.csv,text/csv', 'aria-label': 'Archivo CSV' });
  const importar = h('div', { class: 'card' }, h('h2', null, 'Importar desde archivo'),
    h('p', { class: 'mut' }, 'Columnas: periodo (AAAA-MM), ', COLS.join(', '), '. Puedes armar el archivo con los totales de tus reportes SIRE o de tu sistema de facturación. Ledger nunca pide tu Clave SOL.'),
    h('div', { class: 'fila' }, archivo, h('button', { type: 'button', onclick: async () => {
      const f = archivo.files[0];
      if (!f) return toast('Elige un archivo CSV.', true);
      if (f.size > 1_000_000) return toast('El archivo supera 1 MB.', true);
      try { const filas = parsearCSV(await f.text()); await ctx.repo.guardarRegistros(ctx.actual.id, filas); toast(`${filas.length} meses importados.`); recargar(); } catch (err) { toast(err.message, true); }
    } }, 'Importar'),
    h('a', { class: 'btn sec', download: 'plantilla-ledger.csv', href: `data:text/csv;charset=utf-8,${encodeURIComponent(`periodo,${COLS.join(',')}\n${mesDef},${COLS.map((c) => ({ ingresos: 10000, compras: 6000, gastos: 500 }[c] ?? (c.startsWith('igv_') ? '' : 0))).join(',')}\n`)}` }, 'Descargar plantilla')));

  const csv = () => {
    const filas = [['periodo', ...COLS].join(','), ...registros.map((r) => [r.periodo, ...COLS.map((c) => r[c] ?? '')].join(','))];
    const a = h('a', { href: URL.createObjectURL(new Blob([filas.join('\n')], { type: 'text/csv' })), download: `ledger-${ctx.actual.nombre.replace(/[^\w-]+/g, '_')}.csv` });
    a.click(); URL.revokeObjectURL(a.href);
  };

  const tabla = h('div', { class: 'card' }, h('h2', null, 'Meses registrados'),
    registros.length ? h('div', { class: 'tablaw' }, h('table', null,
      h('thead', null, h('tr', null, h('th', null, 'Mes'), visibles.map((c) => h('th', { class: 'n', title: NOMBRE[c] }, CORTO[c])), edita && h('th'))),
      h('tbody', null, [...registros].reverse().map((r) => h('tr', null, h('td', null, nombrePeriodo(r.periodo)), visibles.map((c) => h('td', { class: 'n' }, r[c] == null || r[c] === 0 ? '—' : soles(r[c]))),
        edita && h('td', null, h('button', { class: 'sec', onclick: async () => { if (confirm(`¿Borrar ${nombrePeriodo(r.periodo)}?`)) { await ctx.repo.borrarRegistro(ctx.actual.id, r.periodo); recargar(); } } }, 'Borrar'))))))) : h('p', { class: 'mut' }, 'Todavía no hay meses registrados.'),
    h('button', { class: 'sec sinimp', onclick: csv, disabled: !registros.length }, 'Exportar CSV'));

  return h('div', null, h('h1', null, 'Registros mensuales'), edita ? [form, importar] : h('div', { class: 'alerta aviso' }, 'Permiso de solo lectura.'), tabla);
}
