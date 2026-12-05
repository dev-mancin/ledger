import { h, campo, toast } from '../ui.js';
import { NOMBRES_REGIMEN, NOMBRE_CATEGORIA } from '../engine/index.js';
import { cargarEjemplo } from '../data/ejemplo.js';

export async function vistaPerfil(ctx) {
  const forzarNuevo = location.hash.includes('nuevo');
  const p = ctx.actual && !forzarNuevo ? { ...ctx.actual } : { tipo_persona: 'natural', rentas: [], actividades: [], establecimientos: 1 };
  const nuevo = !p.id;
  if (!nuevo && p.permiso !== 'edicion') return h('div', { class: 'alerta aviso' }, h('b', null, 'Solo lectura'), 'Tienes permiso de lectura sobre este contribuyente.');
  const ent = (id, props) => h('input', { id, ...props });
  const nombre = ent('nombre', { required: true, minlength: 2, maxlength: 120, value: p.nombre || '' });
  const tipo = h('select', null, [['natural', 'Persona natural'], ['juridica', 'Persona jurídica (empresa)']].map(([v, t]) => h('option', { value: v, selected: p.tipo_persona === v }, t)));
  const ruc = ent('ruc', { inputmode: 'numeric', pattern: '[0-9]{11}', maxlength: 11, value: p.ruc || '' });
  const inicio = ent('ini', { type: 'date', value: p.inicio_actividades ? String(p.inicio_actividades).slice(0, 10) : '' });
  const regimen = h('select', null, h('option', { value: '' }, '— Aún no tengo / no sé —'), ['NRUS', 'RER', 'RMT', 'RG'].map((r) => h('option', { value: r, selected: p.regimen_actual === r }, NOMBRES_REGIMEN[r])));
  const trab = ent('trab', { type: 'number', min: 0, max: 100000, value: p.trabajadores_turno ?? 0 });
  const activos = ent('act', { type: 'number', min: 0, step: '0.01', value: p.activos_fijos ?? 0 });
  const estab = ent('est', { type: 'number', min: 0, max: 1000, value: p.establecimientos ?? 1 });
  const vinc = h('input', { type: 'checkbox', checked: !!p.vinculadas });
  const ingVinc = ent('iv', { type: 'number', min: 0, step: '0.01', value: p.ingresos_vinculadas ?? 0 });
  const coef = ent('coef', { type: 'number', min: 0, max: 1, step: '0.000001', value: p.coeficiente ?? '' });
  const flag = (k, t) => ({ k, el: h('input', { type: 'checkbox', checked: !!p[k] }), t });
  const flags = [flag('emite_facturas', 'Emito facturas (puede restringir NRUS)'), flag('sucursal_extranjera', 'Soy sucursal/agencia de empresa del exterior'), flag('ley_especial', 'Estoy en un régimen de ley especial (ej. Amazonía)'), flag('buen_contribuyente', 'Estoy en la lista de Buenos Contribuyentes')];
  const acts = ctx.reglas.actividades.map((a) => ({ id: a.id, el: h('input', { type: 'checkbox', checked: (p.actividades || []).includes(a.id) }), t: a.label }));
  const chk = (x) => h('label', { class: 'chk' }, x.el, x.t);

  const form = h('form', { class: 'card', onsubmit: async (e) => {
    e.preventDefault();
    const datos = {
      ...(p.id ? { id: p.id } : {}),
      nombre: nombre.value.trim(), tipo_persona: tipo.value, ruc: ruc.value.trim() || null,
      rentas: tipo.value === 'juridica' ? ['3'] : (p.rentas || []), inicio_actividades: inicio.value || null,
      regimen_actual: regimen.value || null, trabajadores_turno: Number(trab.value) || 0, activos_fijos: Number(activos.value) || 0,
      establecimientos: Number(estab.value) || 0, vinculadas: vinc.checked, ingresos_vinculadas: Number(ingVinc.value) || 0,
      actividades: acts.filter((a) => a.el.checked).map((a) => a.id), coeficiente: coef.value === '' ? null : Number(coef.value),
    };
    for (const f of flags) datos[f.k] = f.el.checked;
    try {
      const g = await ctx.repo.guardarContribuyente(datos);
      sessionStorage.setItem('ledger_actual', g.id);
      toast('Perfil guardado.');
      ctx.ir(nuevo ? 'fuentes' : 'panel');
    } catch (err) { toast(err.message, true); }
  } },
    h('div', { class: 'grid2' }, campo('Nombre o razón social', nombre), campo('Tipo', tipo), campo('RUC', ruc, '11 dígitos. Define tus fechas de vencimiento.'), campo('Inicio de actividades', inicio, 'Si empezaste a mitad de año, el sistema proyecta el año completo.')),
    h('h2', null, 'Tus rentas'),
    h('p', null, (p.rentas || []).length ? (p.rentas || []).map((r) => NOMBRE_CATEGORIA[r]).join(' · ') : 'Aún sin definir', ' ', h('a', { href: '#/fuentes' }, 'Se deducen de tus fuentes de ingreso')),
    h('h2', null, 'Negocio (3ª categoría)'),
    h('div', { class: 'grid2' }, campo('Régimen actual', regimen), campo('Personas por turno', trab), campo('Activos fijos (S/)', activos, 'Sin predios ni vehículos'), campo('Establecimientos', estab),
      campo('Coeficiente (opcional)', coef, 'Renta neta ÷ ingresos del año anterior. Se usa si supera 1.5%.')),
    h('div', { class: 'grid2' }, flags.map(chk), h('label', { class: 'chk' }, vinc, 'Tengo empresas vinculadas'), campo('Ingresos de vinculadas (S/)', ingVinc)),
    h('h2', null, 'Actividades que excluyen regímenes'), h('div', { class: 'grid2' }, acts.map(chk)),
    h('div', { class: 'fila' }, h('button', { type: 'submit' }, nuevo ? 'Crear perfil' : 'Guardar cambios'),
      !nuevo && h('button', { type: 'button', class: 'pel', onclick: async () => {
        if (!confirm(`Se eliminará "${p.nombre}" y todos sus registros. Esta acción no se puede deshacer.`)) return;
        try { await ctx.repo.borrarContribuyente(p.id); sessionStorage.removeItem('ledger_actual'); toast('Contribuyente eliminado.'); ctx.ir('perfil'); } catch (err) { toast(err.message, true); }
      } }, 'Eliminar')));
  return h('div', null, h('h1', null, nuevo ? 'Crea tu perfil tributario' : 'Perfil tributario'),
    h('p', { class: 'mut' }, 'Nunca pedimos ni guardamos tu Clave SOL.'),
    !ctx.actual ? h('div', { class: 'alerta' }, h('b', null, 'Empieza creando tu perfil'), 'Las demás secciones (Panel, Registros, Caja…) se activan cuando exista un perfil.',
      ctx.repo.modo === 'local' ? h('div', { class: 'fila' }, h('button', { type: 'button', onclick: async () => { try { const c = await cargarEjemplo(ctx.repo); sessionStorage.setItem('ledger_actual', c.id); localStorage.setItem('ledger:demo', c.id); sessionStorage.setItem('ledger:tutorial', '0'); toast('Demo lista: sigue la guía con datos ficticios.'); ctx.ir('panel'); } catch (e) { toast(e.message, true); } } }, 'Ver demo guiada con datos de ejemplo')) : null) : null,
    form,
    !nuevo && h('p', null, h('a', { href: '#/perfil?nuevo' }, '+ Agregar otro contribuyente')));
}
