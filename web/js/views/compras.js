import { h, campo, soles, toast, nombrePeriodo } from '../ui.js';
import { icono } from '../icons.js';
import { TIPOS_DOC, validarCompra, resumenCompras, parsearSire, totalesVentasSire, rucValido, aISO } from '../engine/index.js';

const NIVEL = { alto: 'etq mal', aviso: 'etq mal', info: 'etq' };
const CRED = { si: ['etq', 'Con crédito fiscal'], revisar: ['etq mal', 'Revisar'], no: ['etq mal', 'Sin crédito fiscal'] };

export async function vistaCompras(ctx) {
  const p = ctx.actual;
  const edita = p.permiso === 'edicion';
  const recargar = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
  const todas = await ctx.repo.listarCompras(p.id);
  const hoy = new Date();
  const defecto = todas.length ? todas[todas.length - 1].periodo.slice(0, 7) : aISO(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)).slice(0, 7);
  const sel = new URLSearchParams(location.hash.split('?')[1] || '').get('mes') || defecto;
  const mes = h('input', { type: 'month', value: sel, 'aria-label': 'Mes a revisar', onchange: (e) => { location.hash = `#/compras?mes=${e.target.value}`; } });
  const delMes = todas.filter((c) => c.periodo.slice(0, 7) === sel);
  const r = resumenCompras(delMes, ctx.reglas);

  // ---- Alta manual ----
  const f = {
    fecha: h('input', { type: 'date', required: true, value: `${sel}-01` }),
    tipo: h('select', null, ['01', '03', '07', '08', '12', '00'].map((k) => h('option', { value: k }, `${k} – ${TIPOS_DOC[k]}`))),
    serie: h('input', { required: true, maxlength: 6, placeholder: 'F001' }), numero: h('input', { required: true, maxlength: 12 }),
    ruc: h('input', { required: true, pattern: '[0-9]{11}', maxlength: 11, inputmode: 'numeric' }),
    base: h('input', { type: 'number', min: 0, step: '0.01', required: true }), igv: h('input', { type: 'number', min: 0, step: '0.01', required: true }), total: h('input', { type: 'number', min: 0, step: '0.01', required: true }),
    giro: h('select', null, h('option', { value: '' }, 'Sin responder'), h('option', { value: 'si' }, 'Sí, es de mi giro'), h('option', { value: 'no' }, 'No es de mi giro')),
    pago: h('select', null, h('option', { value: '' }, 'Sin responder'), h('option', { value: 'bancarizado' }, 'Banco / medio bancarizado'), h('option', { value: 'efectivo' }, 'Efectivo')),
    det: h('input', { type: 'checkbox' }), detDep: h('input', { type: 'checkbox' }),
  };
  f.base.addEventListener('input', () => { if (!f.igv.value) f.igv.value = (Number(f.base.value) * ctx.reglas.tasa_igv).toFixed(2); f.total.value = (Number(f.base.value) + Number(f.igv.value)).toFixed(2); });
  const alta = h('form', { class: 'card', onsubmit: async (e) => {
    e.preventDefault();
    const c = { periodo: f.fecha.value.slice(0, 7), fecha_emision: f.fecha.value, tipo_doc: f.tipo.value, serie: f.serie.value.trim().toUpperCase(), numero: f.numero.value.trim(), ruc_proveedor: f.ruc.value.trim(),
      base: Number(f.base.value), igv: Number(f.igv.value), total: Number(f.total.value), relacionado_giro: f.giro.value === '' ? null : f.giro.value === 'si', medio_pago: f.pago.value || null, sujeto_detraccion: f.det.checked, detraccion_depositada: f.detDep.checked };
    try { await ctx.repo.guardarCompras(p.id, [c]); toast('Comprobante guardado.'); location.hash = `#/compras?mes=${c.periodo}`; recargar(); } catch (err) { toast(err.message, true); }
  } },
    h('h2', null, 'Registrar un comprobante de compra'),
    h('div', { class: 'grid2' }, campo('Fecha de emisión', f.fecha), campo('Tipo', f.tipo), campo('Serie', f.serie), campo('Número', f.numero), campo('RUC del proveedor', f.ruc),
      campo('Base imponible', f.base), campo('IGV', f.igv), campo('Total', f.total), campo('¿Es de tu giro?', f.giro), campo('¿Cómo se pagó?', f.pago),
      h('label', { class: 'chk' }, f.det, 'Sujeta a detracción'), h('label', { class: 'chk' }, f.detDep, 'Ya depositaste la detracción')),
    h('button', { type: 'submit' }, 'Validar y guardar'));

  // ---- Importar SIRE ----
  const archivo = h('input', { type: 'file', accept: '.txt,.csv,text/plain,text/csv', 'aria-label': 'Archivo SIRE' });
  const tipoArch = h('select', { 'aria-label': 'Tipo de archivo' }, h('option', { value: 'compras' }, 'Registro de compras (RCE)'), h('option', { value: 'ventas' }, 'Registro de ventas (RVIE)'));
  const importar = h('div', { class: 'card' }, h('h2', null, 'Importar archivo del SIRE'),
    h('p', { class: 'mut' }, 'Descarga la propuesta del SIRE desde SUNAT Operaciones en Línea (tú entras con tu Clave SOL en SUNAT; Ledger nunca la pide) y súbela aquí. Reconoce las columnas por su nombre. Si tu archivo no se reconoce, usa un CSV con las columnas: fecha emision, tipo, serie, numero, ruc, base, igv, total.'),
    h('div', { class: 'fila' }, tipoArch, archivo, h('button', { type: 'button', onclick: async () => {
      const a = archivo.files[0];
      if (!a) return toast('Elige un archivo.', true);
      if (a.size > 1_000_000) return toast('El archivo supera 1 MB.', true);
      try {
        const t = tipoArch.value;
        const x = parsearSire(await a.text(), t);
        if (x.columnasFaltantes.length) throw new Error(`No se encontraron las columnas: ${x.columnasFaltantes.join(', ')}.`);
        if (!x.filas.length) throw new Error(x.errores[0] || 'El archivo no tiene filas válidas.');
        if (x.filas.length > 2000) throw new Error('Máximo 2000 comprobantes por archivo.');
        if (t === 'compras') {
          await ctx.repo.guardarCompras(p.id, x.filas.map((c) => ({ ...c, periodo: c.periodo.slice(0, 7) })));
        } else {
          const tot = totalesVentasSire(x.filas);
          const existentes = new Map((await ctx.repo.listarRegistros(p.id)).map((q) => [q.periodo, q]));
          await ctx.repo.guardarRegistros(p.id, Object.entries(tot).map(([per, v]) => ({ ...(existentes.get(per) || {}), periodo: per, origen: 'csv', ingresos: v.ingresos, igv_ventas: v.igv_ventas })));
        }
        toast(`${x.filas.length} comprobantes importados${x.errores.length ? `; ${x.errores.length} filas omitidas` : ''}.`);
        recargar();
      } catch (err) { toast(err.message, true); }
    } }, 'Importar')));

  const pasar = h('button', { class: 'sec', disabled: !delMes.length || !edita, onclick: async () => {
    try {
      const reg = (await ctx.repo.listarRegistros(p.id)).find((q) => q.periodo === sel) || { periodo: sel };
      await ctx.repo.guardarRegistros(p.id, [{ ...reg, periodo: sel, compras: r.base_total, igv_compras: r.igv_credito }]);
      toast('Registros del mes actualizados con el IGV que sí da crédito.'); recargar();
    } catch (err) { toast(err.message, true); }
  } }, 'Pasar totales a Registros');

  const tabla = h('div', { class: 'card tablaw' }, h('h2', null, `Compras de ${nombrePeriodo(`${sel}`)}`), campo('Mes', mes),
    delMes.length ? h('table', null, h('thead', null, h('tr', null, ['Fecha', 'Documento', 'Proveedor', 'Base', 'IGV', 'Crédito fiscal', 'Observaciones', ''].map((t) => h('th', null, t)))),
      h('tbody', null, r.filas.map(({ compra: c, credito, hallazgos }) => h('tr', null,
        h('td', null, c.fecha_emision), h('td', null, `${c.tipo_doc} ${c.serie}-${c.numero}`), h('td', null, c.ruc_proveedor, rucValido(c.ruc_proveedor) ? '' : [' ', icono('alert-triangle', 'RUC no válido', 'ico-aviso')]),
        h('td', { class: 'n' }, soles(c.base)), h('td', { class: 'n' }, soles(c.igv)), h('td', null, h('span', { class: CRED[credito][0] }, CRED[credito][1])),
        h('td', null, hallazgos.map((x) => h('div', { class: 'mut' }, h('span', { class: NIVEL[x.nivel] }, x.nivel === 'info' ? 'dato' : 'alerta'), ' ', x.texto))),
        h('td', null, edita ? h('button', { class: 'sec', onclick: async () => { if (confirm('¿Quitar este comprobante?')) { await ctx.repo.borrarCompra(p.id, c.id); recargar(); } } }, 'Quitar') : null))))) : h('p', { class: 'mut' }, 'No hay comprobantes en este mes.'),
    delMes.length ? h('div', { class: 'grid' },
      h('div', null, h('div', { class: 'mut' }, 'IGV con derecho a crédito'), h('div', { class: 'grande' }, soles(r.igv_credito))),
      h('div', null, h('div', { class: 'mut' }, 'IGV por revisar'), h('div', { class: 'grande' }, soles(r.igv_revisar))),
      h('div', null, h('div', { class: 'mut' }, 'IGV sin derecho'), h('div', { class: 'grande' }, soles(r.igv_perdido)))) : null,
    pasar);

  return h('div', null, h('h1', null, 'Validador de compras'),
    h('p', { class: 'mut' }, 'Revisa cada comprobante antes de usar su IGV: tipo de documento, RUC, giro del negocio, bancarización, plazo de 12 meses y detracción. Es una guía; la decisión final es de tu contador.'),
    tabla, edita ? [alta, importar] : h('div', { class: 'alerta aviso' }, 'Permiso de solo lectura.'));
}
