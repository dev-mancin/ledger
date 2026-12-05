import { h, campo, toast } from '../ui.js';
import { validarReglas, validarCronograma } from '../data/validacion.js';

const MAX = 200000;

export async function vistaAdmin(ctx) {
  if (!ctx.esAdmin) return h('div', null, h('h1', null, 'Administración'), h('div', { class: 'alerta aviso' }, 'No tienes permisos de administrador. Para otorgarlos, agrega tu usuario a la tabla "administradores" desde el panel de Supabase.'));
  const recargar = async () => { ctx.remotasCargadas = false; window.dispatchEvent(new HashChangeEvent('hashchange')); };
  const versiones = await ctx.repo.reglasPublicadas();
  const cronos = await ctx.repo.cronogramasPublicados();

  const parse = (t) => {
    if (t.length > MAX) throw new Error('El JSON es demasiado grande.');
    try { return JSON.parse(t); } catch { throw new Error('El texto no es JSON válido.'); }
  };

  // ---- Reglas ----
  const version = h('input', { placeholder: '2027.1', maxlength: 20, required: true });
  const desde = h('input', { type: 'date', required: true });
  const estado = h('select', null, ['borrador', 'validado'].map((x) => h('option', { value: x }, x)));
  const areaR = h('textarea', { rows: 8, spellcheck: 'false', placeholder: 'Pega aquí el JSON de reglas' });
  const salidaR = h('div');
  const formReglas = h('form', { class: 'card', onsubmit: async (e) => {
    e.preventDefault();
    try {
      const c = parse(areaR.value); const p = validarReglas(c);
      if (p.length) { salidaR.replaceChildren(h('div', { class: 'alerta critico' }, h('b', null, 'Reglas inválidas'), h('ul', null, p.map((x) => h('li', null, x))))); return; }
      if (!confirm(`Se publicará la versión ${version.value} (${estado.value}) para todos los usuarios. ¿Continuar?`)) return;
      await ctx.repo.publicarReglas(version.value.trim(), desde.value, estado.value, c);
      toast('Reglas publicadas.'); await recargar();
    } catch (err) { toast(err.message, true); }
  } }, h('h2', null, 'Publicar reglas de un ejercicio'),
    h('p', { class: 'mut' }, 'El año de la regla sale de la fecha "vigente desde". Si hay varias versiones del mismo año, rige la más reciente. Usa "borrador" hasta que un contador las valide.'),
    h('div', { class: 'grid2' }, campo('Versión', version), campo('Vigente desde', desde), campo('Estado', estado)), campo('JSON', areaR),
    h('button', { type: 'submit' }, 'Validar y publicar'), salidaR);

  // ---- Cronograma ----
  const anio = h('input', { type: 'number', min: 2020, max: 2100, required: true });
  const areaC = h('textarea', { rows: 8, spellcheck: 'false', placeholder: 'Pega aquí el JSON del cronograma (12 periodos × 7 fechas)' });
  const salidaC = h('div');
  const formCron = h('form', { class: 'card', onsubmit: async (e) => {
    e.preventDefault();
    try {
      const c = parse(areaC.value); const p = validarCronograma(c);
      if (p.length) { salidaC.replaceChildren(h('div', { class: 'alerta critico' }, h('b', null, 'Cronograma inválido'), h('ul', null, p.slice(0, 12).map((x) => h('li', null, x))))); return; }
      if (!confirm(`Se publicará el cronograma ${anio.value} para todos los usuarios. ¿Continuar?`)) return;
      await ctx.repo.publicarCronograma(Number(anio.value), c.fuente || 'SUNAT', c);
      toast('Cronograma publicado.'); await recargar();
    } catch (err) { toast(err.message, true); }
  } }, h('h2', null, 'Publicar cronograma mensual'),
    h('div', { class: 'grid2' }, campo('Año', anio)), campo('JSON', areaC), h('button', { type: 'submit' }, 'Validar y publicar'), salidaC);

  const sembrar = h('button', { class: 'sec', onclick: async () => {
    try {
      const a = ctx.reglas.anio_base || ctx.ejercicio;
      const r = await ctx.leerJson(`js/data/reglas-${a}.json`); const c = await ctx.leerJson(`js/data/cronograma-${a}.json`);
      if (!r || !c) throw new Error('No hay archivos incluidos para ese año.');
      if (validarReglas(r).length || validarCronograma(c).length) throw new Error('Los archivos incluidos no pasan la validación.');
      if (!confirm(`Se publicarán en la base las reglas y el cronograma ${a} incluidos en el sitio. ¿Continuar?`)) return;
      await ctx.repo.publicarReglas(r.version, r.vigencia.desde, 'borrador', r);
      await ctx.repo.publicarCronograma(a, c.fuente, c);
      toast('Publicado.'); await recargar();
    } catch (err) { toast(err.message, true); }
  } }, 'Publicar las reglas y el cronograma incluidos en el sitio');

  return h('div', null, h('h1', null, 'Administración de reglas'),
    h('div', { class: 'alerta' }, 'Solo los administradores con verificación en dos pasos pueden publicar. Los usuarios reciben estos datos en su próxima carga; si algo no pasa la validación, la app sigue con los archivos incluidos en el sitio.'),
    h('div', { class: 'card' }, h('h2', null, 'Publicado hoy'),
      versiones.length ? h('ul', null, versiones.map((v) => h('li', null, `Reglas ${v.version} · desde ${v.vigente_desde} · ${v.estado}`))) : h('p', { class: 'mut' }, 'Aún no hay reglas en la base: la app usa los archivos del sitio.'),
      cronos.length ? h('ul', null, cronos.map((c) => h('li', null, `Cronograma ${c.anio} · ${c.fuente}`))) : null, sembrar),
    formReglas, formCron);
}
