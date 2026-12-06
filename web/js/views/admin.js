import { h, campo, toast } from '../ui.js';
import { icono } from '../icons.js';
import { validarReglas, validarCronograma } from '../data/validacion.js';
import { editorReglas, editorCronograma } from './admin-reglas.js';
import { errorDeClave } from './acceso.js';

const MAX = 200000;
const dia = (x) => (x ? String(x).slice(0, 10) : '—');
const fecha = (x) => (x ? String(x).slice(0, 16).replace('T', ' ') : '—');
const parse = (t) => {
  if (t.length > MAX) throw new Error('El JSON es demasiado grande.');
  try { return JSON.parse(t); } catch { throw new Error('El texto no es JSON válido.'); }
};
const ETQ_ACCION = {
  admin_otorgado: 'Administrador otorgado', admin_quitado: 'Administrador quitado', usuario_bloqueado: 'Usuario bloqueado', usuario_desbloqueado: 'Usuario desbloqueado',
  usuario_eliminado: 'Usuario eliminado', reglas_insert: 'Reglas publicadas', reglas_update: 'Reglas editadas', reglas_delete: 'Reglas eliminadas',
  anuncio_insert: 'Anuncio publicado', anuncio_update: 'Anuncio editado', anuncio_delete: 'Anuncio eliminado',
  cronograma_insert: 'Cronograma publicado', cronograma_update: 'Cronograma editado', cronograma_delete: 'Cronograma eliminado',
};
const PESTANAS = [['resumen', 'Resumen', 'home'], ['usuarios', 'Usuarios', 'users'], ['reglas', 'Reglas', 'file-text'], ['cronogramas', 'Cronogramas', 'calendar'], ['anuncios', 'Anuncios', 'info'], ['bitacora', 'Bitácora', 'list'], ['acceso', 'Mi acceso', 'user']];
let pestanaActual = 'resumen';

const tabla = (cab, filas, vacio = 'Sin datos.') => (filas.length
  ? h('div', { class: 'card tablaw' }, h('table', null, h('thead', null, h('tr', null, cab.map((c) => h('th', { class: c.n ? 'n' : null }, c.t)))), h('tbody', null, filas)))
  : h('div', { class: 'card' }, h('p', { class: 'mut' }, vacio)));

export async function vistaAdmin(ctx) {
  if (!ctx.esAdmin) return h('div', null, h('h1', null, 'Administración'), h('div', { class: 'alerta aviso' }, 'Esta sección es solo para administradores con verificación en dos pasos.'));
  const repo = ctx.repo;
  const contenido = h('div', { class: 'admin-cont' });
  const recargarReglas = () => { ctx.remotasCargadas = false; };

  const accion = async (fn, ok, confirmar) => {
    if (confirmar && !confirm(confirmar)) return;
    try { await fn(); toast(ok); await mostrar(pestanaActual); } catch (err) { toast(err.message, true); }
  };
  const btn = (texto, onclick, clase = 'sec', ic = null) => h('button', { type: 'button', class: clase, onclick }, ic ? icono(ic) : null, texto);

  // ------------------------------------------------------------------ Pestañas
  async function resumen() {
    const r = await repo.adminResumen();
    const k = (t, v) => h('div', { class: 'card kpi' }, h('span', { class: 'mut' }, t), h('b', null, String(v)));
    return h('div', null,
      h('div', { class: 'admin-kpis' }, k('Usuarios', r.usuarios), k('Con correo confirmado', r.confirmados), k('Bloqueados', r.bloqueados), k('Administradores', r.administradores),
        k('Contribuyentes', r.contribuyentes), k('Meses registrados', r.registros), k('Accesos de contador activos', r.membresias_activas), k('Versiones de reglas', r.versiones_reglas), k('Cronogramas', r.cronogramas)),
      h('p', { class: 'mut' }, 'Solo conteos de la plataforma. Los datos tributarios y financieros de los usuarios no se muestran en este panel.'));
  }

  async function usuarios() {
    const lista = await repo.adminUsuarios();
    const yo = ctx.sesion && ctx.sesion.user && ctx.sesion.user.id;
    const filtro = h('input', { type: 'search', placeholder: 'Buscar por correo', 'aria-label': 'Buscar usuario' });
    const cuerpo = h('tbody');
    const pintar = () => {
      const q = filtro.value.trim().toLowerCase();
      cuerpo.replaceChildren(...lista.filter((u) => !q || (u.email || '').toLowerCase().includes(q)).map((u) => {
        const yoMismo = u.id === yo;
        return h('tr', null,
          h('td', null, u.email || '—', yoMismo ? h('span', { class: 'etq' }, 'Tú') : null),
          h('td', null, dia(u.creado_en)), h('td', null, fecha(u.ultimo_acceso)),
          h('td', null, u.bloqueado ? h('span', { class: 'etq mal' }, 'Bloqueado') : u.confirmado ? h('span', { class: 'etq' }, 'Activo') : h('span', { class: 'etq mal' }, 'Sin confirmar')),
          h('td', null, u.es_admin ? h('span', { class: 'etq' }, 'Administrador') : 'Usuario'),
          h('td', { class: 'acciones' }, yoMismo ? h('span', { class: 'mut' }, '—') : h('div', { class: 'fila' },
            btn(u.es_admin ? 'Quitar admin' : 'Hacer admin', () => accion(() => repo.adminDarAdmin(u.id, !u.es_admin), u.es_admin ? 'Rol de administrador quitado.' : 'Ahora es administrador.',
              u.es_admin ? `¿Quitar el rol de administrador a ${u.email}?` : `¿Dar acceso total de administrador a ${u.email}?`)),
            btn(u.bloqueado ? 'Desbloquear' : 'Bloquear', () => accion(() => repo.adminBloquear(u.id, !u.bloqueado), u.bloqueado ? 'Usuario desbloqueado.' : 'Usuario bloqueado.',
              u.bloqueado ? null : `¿Bloquear a ${u.email}? No podrá iniciar sesión hasta que lo desbloquees.`)),
            u.es_admin ? null : btn('Eliminar', () => accion(() => repo.adminEliminarUsuario(u.id), 'Usuario eliminado.',
              `Se eliminará a ${u.email} con todos sus contribuyentes y registros. No se puede deshacer. ¿Continuar?`), 'peligro', 'trash'))));
      }));
    };
    filtro.addEventListener('input', pintar); pintar();
    return h('div', null, h('div', { class: 'card' }, h('div', { class: 'fila' }, h('div', null, campo('Buscar', filtro)))),
      h('div', { class: 'card tablaw' }, h('table', null, h('thead', null, h('tr', null, ['Correo', 'Alta', 'Último acceso', 'Estado', 'Rol'].map((c) => h('th', null, c)), h('th', null, 'Acciones'))), cuerpo)),
      h('p', { class: 'mut' }, `${lista.length} usuario(s). Máximo 500 más recientes.`));
  }

  async function reglasJson() {
    const versiones = await repo.reglasPublicadas();
    const version = h('input', { placeholder: '2027.1', maxlength: 20, required: true });
    const desde = h('input', { type: 'date', required: true });
    const estado = h('select', null, ['borrador', 'validado'].map((x) => h('option', { value: x }, x)));
    const area = h('textarea', { rows: 12, spellcheck: 'false', placeholder: 'Pega aquí el JSON de reglas o pulsa «Editar» en una versión' });
    const salida = h('div');
    const form = h('form', { class: 'card', onsubmit: async (e) => {
      e.preventDefault();
      try {
        const c = parse(area.value); const p = validarReglas(c);
        if (p.length) { salida.replaceChildren(h('div', { class: 'alerta critico' }, h('b', null, 'Reglas inválidas'), h('ul', null, p.map((x) => h('li', null, x))))); return; }
        if (!confirm(`Se guardará la versión ${version.value} (${estado.value}) para todos los usuarios. ¿Continuar?`)) return;
        await repo.publicarReglas(version.value.trim(), desde.value, estado.value, c);
        recargarReglas(); toast('Reglas guardadas.'); salida.replaceChildren(); await mostrar('reglas');
      } catch (err) { toast(err.message, true); }
    } }, h('h2', null, 'Publicar o editar reglas'),
      h('p', { class: 'mut' }, 'El año sale de la fecha «vigente desde». Si hay varias versiones del mismo año rige la más reciente. Guardar con el mismo nombre de versión la reemplaza.'),
      h('div', { class: 'grid2' }, campo('Versión', version), campo('Vigente desde', desde), campo('Estado', estado)), campo('JSON', area),
      h('div', { class: 'fila' }, h('button', { type: 'submit' }, 'Validar y guardar')), salida);
    const editar = (v) => { version.value = v.version; desde.value = v.vigente_desde; estado.value = v.estado; area.value = JSON.stringify(v.contenido, null, 2); form.scrollIntoView({ behavior: 'smooth', block: 'start' }); toast(`Versión ${v.version} cargada en el editor.`); };
    return h('div', null,
      tabla([{ t: 'Versión' }, { t: 'Vigente desde' }, { t: 'Estado' }, { t: 'UIT', n: 1 }, { t: 'Acciones' }],
        versiones.map((v) => h('tr', null, h('td', null, v.version), h('td', null, dia(v.vigente_desde)), h('td', null, h('span', { class: 'etq' }, v.estado)), h('td', { class: 'n' }, String(v.contenido && v.contenido.uit)),
          h('td', null, h('div', { class: 'fila' }, btn('Editar', () => editar(v), 'sec', 'edit'),
            btn('Eliminar', () => accion(async () => { await repo.adminEliminarReglas(v.version); recargarReglas(); }, 'Versión eliminada.', `¿Eliminar la versión ${v.version}? La app volverá a las reglas incluidas en el sitio.`), 'peligro', 'trash'))))),
        'No hay reglas en la base: la app usa los archivos del sitio.'),
      h('div', { class: 'fila' }, btn('Publicar las reglas y el cronograma incluidos en el sitio', () => accion(async () => {
        const a = ctx.reglas.anio_base || ctx.ejercicio;
        const r = await ctx.leerJson(`js/data/reglas-${a}.json`); const c = await ctx.leerJson(`js/data/cronograma-${a}.json`);
        if (!r || !c) throw new Error('No hay archivos incluidos para ese año.');
        if (validarReglas(r).length || validarCronograma(c).length) throw new Error('Los archivos incluidos no pasan la validación.');
        await repo.publicarReglas(r.version, r.vigencia.desde, 'borrador', r); await repo.publicarCronograma(a, c.fuente, c); recargarReglas();
      }, 'Publicado.', 'Se publicarán en la base las reglas y el cronograma incluidos en el sitio. ¿Continuar?'), 'sec', 'upload')),
      form);
  }

  async function cronogramasJson() {
    const lista = await repo.cronogramasPublicados();
    const anio = h('input', { type: 'number', min: 2020, max: 2100, required: true });
    const area = h('textarea', { rows: 10, spellcheck: 'false', placeholder: 'Pega aquí el JSON del cronograma (12 periodos × 7 fechas) o pulsa «Editar»' });
    const salida = h('div');
    const form = h('form', { class: 'card', onsubmit: async (e) => {
      e.preventDefault();
      try {
        const c = parse(area.value); const p = validarCronograma(c);
        if (p.length) { salida.replaceChildren(h('div', { class: 'alerta critico' }, h('b', null, 'Cronograma inválido'), h('ul', null, p.slice(0, 12).map((x) => h('li', null, x))))); return; }
        if (!confirm(`Se guardará el cronograma ${anio.value} para todos los usuarios. ¿Continuar?`)) return;
        await repo.publicarCronograma(Number(anio.value), c.fuente || 'SUNAT', c);
        recargarReglas(); toast('Cronograma guardado.'); salida.replaceChildren(); await mostrar('cronogramas');
      } catch (err) { toast(err.message, true); }
    } }, h('h2', null, 'Publicar o editar un cronograma'), h('div', { class: 'grid2' }, campo('Año', anio)), campo('JSON', area),
      h('div', { class: 'fila' }, h('button', { type: 'submit' }, 'Validar y guardar')), salida);
    return h('div', null,
      tabla([{ t: 'Año' }, { t: 'Fuente' }, { t: 'Acciones' }], lista.map((c) => h('tr', null, h('td', null, String(c.anio)), h('td', null, c.fuente),
        h('td', null, h('div', { class: 'fila' }, btn('Editar', () => { anio.value = c.anio; area.value = JSON.stringify(c.contenido, null, 2); form.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 'sec', 'edit'),
          btn('Eliminar', () => accion(async () => { await repo.adminEliminarCronograma(c.anio); recargarReglas(); }, 'Cronograma eliminado.', `¿Eliminar el cronograma ${c.anio}?`), 'peligro', 'trash'))))),
        'No hay cronogramas en la base: la app usa los del sitio.'),
      form);
  }

  const deps = { repo, ctx, accion, btn, recargar: recargarReglas, refrescar: () => mostrar(pestanaActual) };
  const avanzado = (t, nodo) => h('details', { class: 'card avanzado' }, h('summary', null, t), nodo);
  async function reglas() {
    return h('div', null, h('div', { class: 'alerta' }, 'Los cambios rigen para todos los usuarios en el siguiente minuto: las fórmulas de cada sección usan estos valores.'),
      await editorReglas(deps), avanzado('Avanzado: versiones y JSON', await reglasJson()));
  }
  async function cronogramas() {
    return h('div', null, await editorCronograma(deps), avanzado('Avanzado: JSON', await cronogramasJson()));
  }

  async function anuncios() {
    const lista = await repo.adminAnuncios();
    const ahora = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const local = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    let editando = null;
    const titulo = h('input', { maxlength: 120, required: true });
    const mensaje = h('textarea', { rows: 3, maxlength: 1000, required: true });
    const nivel = h('select', null, [['info', 'Información'], ['aviso', 'Aviso'], ['importante', 'Importante']].map(([v, t]) => h('option', { value: v }, t)));
    const inicia = h('input', { type: 'datetime-local', required: true, value: local(ahora) });
    const termina = h('input', { type: 'datetime-local' });
    const activo = h('input', { type: 'checkbox', checked: true });
    const titForm = h('h2', null, 'Nuevo anuncio');
    const form = h('form', { class: 'card', onsubmit: async (e) => {
      e.preventDefault();
      try {
        await repo.adminGuardarAnuncio({ id: editando, titulo: titulo.value.trim(), mensaje: mensaje.value.trim(), nivel: nivel.value,
          inicia_en: new Date(inicia.value).toISOString(), termina_en: termina.value ? new Date(termina.value).toISOString() : null, activo: activo.checked });
        ctx.anunciosEn = 0; toast(editando ? 'Anuncio actualizado.' : 'Anuncio publicado: lo verán todos los usuarios.'); await mostrar('anuncios');
      } catch (err) { toast(err.message, true); }
    } }, titForm, h('p', { class: 'mut' }, 'Se muestra como aviso en la app y en la pantalla de acceso, mientras esté activo y dentro de las fechas. Cada usuario puede ocultarlo.'),
      campo('Título', titulo), campo('Mensaje', mensaje),
      h('div', { class: 'grid2' }, campo('Tipo', nivel), campo('Desde', inicia), campo('Hasta (opcional)', termina)),
      h('label', { class: 'chk' }, activo, h('span', null, 'Activo')),
      h('div', { class: 'fila' }, h('button', { type: 'submit' }, 'Guardar anuncio'), btn('Cancelar edición', () => mostrar('anuncios'))));
    const editar = (x) => {
      editando = x.id; titForm.textContent = 'Editar anuncio'; titulo.value = x.titulo; mensaje.value = x.mensaje; nivel.value = x.nivel;
      inicia.value = local(new Date(x.inicia_en)); termina.value = x.termina_en ? local(new Date(x.termina_en)) : ''; activo.checked = x.activo;
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    const vigente = (x) => x.activo && new Date(x.inicia_en) <= ahora && (!x.termina_en || new Date(x.termina_en) > ahora);
    return h('div', null, form, tabla([{ t: 'Título' }, { t: 'Tipo' }, { t: 'Estado' }, { t: 'Desde' }, { t: 'Hasta' }, { t: 'Acciones' }],
      lista.map((x) => h('tr', null, h('td', null, x.titulo), h('td', null, x.nivel), h('td', null, vigente(x) ? h('span', { class: 'etq' }, 'Visible') : h('span', { class: 'etq mal' }, x.activo ? 'Fuera de fechas' : 'Oculto')),
        h('td', null, fecha(x.inicia_en)), h('td', null, fecha(x.termina_en)),
        h('td', null, h('div', { class: 'fila' }, btn('Editar', () => editar(x), 'sec', 'edit'),
          btn('Eliminar', () => accion(async () => { await repo.adminEliminarAnuncio(x.id); ctx.anunciosEn = 0; }, 'Anuncio eliminado.', `¿Eliminar el anuncio «${x.titulo}»?`), 'peligro', 'trash'))))),
      'Todavía no hay anuncios.'));
  }

  async function acceso() {
    const actual = h('input', { type: 'password', autocomplete: 'current-password', maxlength: 128 });
    const nueva = h('input', { type: 'password', autocomplete: 'new-password', maxlength: 128 });
    const repite = h('input', { type: 'password', autocomplete: 'new-password', maxlength: 128 });
    return h('div', null,
      h('div', { class: 'card' }, h('p', null, 'Sesión de administrador: ', h('b', null, (ctx.sesion && ctx.sesion.email) || '—')),
        h('div', { class: 'fila' }, btn('Cerrar sesión', async () => { await repo.cerrarSesion(); ctx.sesion = null; location.hash = '#/acceso'; }, 'sec', 'log-out'))),
      h('form', { class: 'card', onsubmit: async (e) => {
        e.preventDefault();
        try {
          if (nueva.value !== repite.value) throw new Error('Las contraseñas nuevas no coinciden.');
          const ec = errorDeClave(nueva.value); if (ec) throw new Error(ec);
          await repo.cambiarClave(nueva.value, actual.value);
          actual.value = nueva.value = repite.value = ''; toast('Contraseña actualizada.');
        } catch (err) { toast(err.message, true); }
      } }, h('h2', null, 'Cambiar contraseña'),
        h('div', { class: 'grid2' }, campo('Contraseña actual', actual), campo('Contraseña nueva', nueva, '12+ caracteres con minúsculas, mayúsculas y números'), campo('Repite la nueva', repite)),
        h('button', { type: 'submit' }, 'Cambiar contraseña')));
  }

  async function bitacora() {
    const l = await repo.adminBitacora(200);
    return h('div', null, h('p', { class: 'mut' }, 'Registro de todo lo que hacen los administradores. No se puede editar ni borrar.'),
      tabla([{ t: 'Fecha' }, { t: 'Administrador' }, { t: 'Acción' }, { t: 'Objetivo' }],
        l.map((b) => h('tr', null, h('td', null, fecha(b.en)), h('td', null, b.admin || '—'), h('td', null, ETQ_ACCION[b.accion] || b.accion), h('td', null, b.objetivo || '—'))), 'Todavía no hay acciones registradas.'));
  }

  const VISTAS = { resumen, usuarios, reglas, cronogramas, anuncios, bitacora, acceso };
  const barra = h('div', { class: 'pestanas', role: 'tablist', 'aria-label': 'Secciones de administración' });
  async function mostrar(id) {
    pestanaActual = id;
    barra.querySelectorAll('button').forEach((b) => { const on = b.dataset.id === id; b.setAttribute('aria-selected', String(on)); b.classList.toggle('activa', on); });
    contenido.replaceChildren(h('p', { class: 'mut' }, 'Cargando…'));
    try { contenido.replaceChildren(await VISTAS[id]()); } catch (err) { contenido.replaceChildren(h('div', { class: 'alerta critico' }, err.message)); }
  }
  for (const [id, texto, ic] of PESTANAS) barra.append(h('button', { type: 'button', role: 'tab', 'data-id': id, class: 'pestana', onclick: () => mostrar(id) }, icono(ic), texto));
  await mostrar(pestanaActual);
  return h('div', null, h('h1', null, 'Administración de la plataforma'),
    h('div', { class: 'alerta' }, 'Solo administradores con verificación en dos pasos. Aquí se gestiona la plataforma, no los datos de los usuarios: de cada persona solo se ve el correo, las fechas y el estado. Cada acción queda registrada.'), barra, contenido);
}
