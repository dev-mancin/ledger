import { h, campo, soles, toast } from '../ui.js';
import { ORIGENES, DOCUMENTOS, PREGUNTAS, PREGUNTAS_POR_ORIGEN, NOMBRE_CATEGORIA, derivarRentas, preguntasPendientes } from '../engine/index.js';

const mismas = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Guarda en el contribuyente las rentas deducidas de sus fuentes (solo si hay fuentes, o si es empresa). */
export async function sincronizarRentas(ctx, fuentes) {
  const c = ctx.actual;
  let rentas = null;
  if (c.tipo_persona === 'juridica') rentas = ['3'];
  else if (fuentes.length) rentas = derivarRentas(fuentes, c).rentas;
  if (!rentas || mismas([...(c.rentas || [])].sort(), rentas)) return;
  const g = await ctx.repo.guardarContribuyente({ ...c, rentas });
  ctx.actual = { ...c, ...g, rentas, mi_rol: c.mi_rol, permiso: c.permiso };
}

const triEstado = (valor) => {
  const sel = h('select', null,
    h('option', { value: '' }, 'Sin responder'),
    h('option', { value: 'si', selected: valor === true }, 'Sí'),
    h('option', { value: 'no', selected: valor === false }, 'No'));
  return sel;
};
const leerTri = (sel) => (sel.value === 'si' ? true : sel.value === 'no' ? false : null);

const CHIP_CONF = { alta: 'etq', media: 'etq mal', baja: 'etq mal' };
const TXT_CONF = { alta: 'Seguro', media: 'Probable: conviene validar', baja: 'Dudoso: revisa con un contador' };

export async function vistaFuentes(ctx) {
  const c = ctx.actual;
  const edita = c.permiso === 'edicion';
  const recargar = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
  const fuentes = await ctx.repo.listarFuentes(c.id);
  await sincronizarRentas(ctx, fuentes);
  const { rentas, clasificadas, hayRevision } = derivarRentas(fuentes, c);
  const empresa = c.tipo_persona === 'juridica';

  const resumen = h('div', { class: 'card' },
    h('h2', null, 'Tus rentas'),
    empresa ? h('p', null, 'Eres persona jurídica: todas tus rentas son de ', h('b', null, '3ª categoría'), '.')
      : rentas.length ? h('div', null, h('div', { class: 'fila' }, rentas.map((r) => h('span', { class: 'etq' }, NOMBRE_CATEGORIA[r]))),
        h('p', { class: 'mut' }, 'Se deducen de tus fuentes de ingreso. Si agregas o cambias una fuente, se actualizan solas.'))
        : h('p', { class: 'mut' }, 'Agrega tus fuentes de ingreso y Ledger deduce a qué categoría pertenece cada una.'),
    hayRevision ? h('div', { class: 'alerta aviso' }, h('b', null, 'Hay fuentes por validar'), 'Algunas clasificaciones dependen de hechos que la aplicación no puede comprobar (subordinación, habitualidad). Confírmalas con un contador colegiado.') : null);

  const tarjetas = clasificadas.map(({ fuente: f, clase }) => {
    const pend = preguntasPendientes(f);
    return h('div', { class: 'card' },
      h('div', { class: 'fila' }, h('b', null, f.nombre), h('span', { class: 'etq' }, NOMBRE_CATEGORIA[clase.categoria]), h('span', { class: CHIP_CONF[clase.confianza] }, TXT_CONF[clase.confianza])),
      h('p', { class: 'mut' }, `${ORIGENES[f.origen]} · ${DOCUMENTOS[f.documento || 'ninguno']} · ${soles(f.monto_mensual)} al mes${f.desde ? ` · desde ${f.desde}` : ''}`),
      h('ul', null, clase.motivos.map((m) => h('li', null, m))),
      h('p', { class: 'mut' }, `Base legal: ${clase.norma}`),
      pend.length && edita ? h('div', { class: 'alerta' }, h('b', null, 'Responde para afinar la categoría'),
        pend.map((k) => h('div', { class: 'fila' }, h('span', null, PREGUNTAS[k]),
          ...[['Sí', true], ['No', false]].map(([t, v]) => h('button', { class: 'sec', onclick: async () => {
            try { await ctx.repo.guardarFuente(c.id, { ...f, [k]: v }); recargar(); } catch (e) { toast(e.message, true); }
          } }, t))))) : null,
      edita ? h('button', { class: 'pel', onclick: async () => {
        if (!confirm(`¿Quitar la fuente "${f.nombre}"?`)) return;
        try { await ctx.repo.borrarFuente(c.id, f.id); recargar(); } catch (e) { toast(e.message, true); }
      } }, 'Quitar') : null);
  });

  // ---- Formulario ----
  const nombre = h('input', { required: true, minlength: 2, maxlength: 80, placeholder: 'Ej.: Sueldo en Empresa X' });
  const origen = h('select', null, Object.entries(ORIGENES).map(([k, t]) => h('option', { value: k }, t)));
  const documento = h('select', null, Object.entries(DOCUMENTOS).map(([k, t]) => h('option', { value: k }, t)));
  const monto = h('input', { type: 'number', min: 0, max: 99999999999, step: '0.01', required: true, value: '' });
  const desde = h('input', { type: 'month' });
  const extras = h('div', { class: 'grid2' });
  let selects = {};
  const pintarExtras = () => {
    selects = {};
    const claves = PREGUNTAS_POR_ORIGEN[origen.value] || [];
    extras.replaceChildren(...claves.map((k) => { selects[k] = triEstado(null); return campo(PREGUNTAS[k], selects[k]); }));
  };
  origen.addEventListener('change', pintarExtras);
  pintarExtras();

  const form = h('form', { class: 'card', onsubmit: async (e) => {
    e.preventDefault();
    const f = { nombre: nombre.value.trim(), origen: origen.value, documento: documento.value, monto_mensual: Number(monto.value) || 0, desde: desde.value || null,
      tiene_negocio_propio: null, subordinacion: null, es_giro_negocio: null, habitual: null, retiene_inquilino: null };
    for (const [k, sel] of Object.entries(selects)) f[k] = leerTri(sel);
    try { await ctx.repo.guardarFuente(c.id, f); toast('Fuente agregada.'); recargar(); } catch (err) { toast(err.message, true); }
  } },
    h('h2', null, 'Agregar una fuente de ingreso'),
    h('p', { class: 'mut' }, 'Una fuente es un origen distinto de ingresos (tu sueldo, un alquiler, tu negocio…). Con tus respuestas Ledger decide la categoría.'),
    h('div', { class: 'grid2' }, campo('Nombre', nombre), campo('¿Por qué te pagan?', origen), campo('¿Qué documento se emite?', documento), campo('Monto mensual aproximado (S/)', monto), campo('Desde (opcional)', desde)),
    extras,
    h('button', { type: 'submit' }, 'Agregar fuente'));

  return h('div', null, h('h1', null, 'Fuentes de ingreso'),
    resumen, tarjetas, !tarjetas.length && !empresa ? h('p', { class: 'mut' }, 'Todavía no hay fuentes.') : null,
    edita ? form : h('div', { class: 'alerta aviso' }, 'Permiso de solo lectura.'));
}
