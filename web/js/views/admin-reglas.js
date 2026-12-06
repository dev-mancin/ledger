import { h, campo, toast } from '../ui.js';
import { icono } from '../icons.js';
import { validarReglas, validarCronograma } from '../data/validacion.js';

// Cada sección del editor corresponde a una sección de la app. tipo: num | pct | texto. `nulo` permite dejar vacío (= sin tope).
const SECCIONES = [
  { id: 'general', t: 'General', app: 'Todas las secciones', campos: [
    { r: 'uit', t: 'UIT (S/)', tipo: 'num' }, { r: 'tasa_igv', t: 'Tasa del IGV (incluye IPM)', tipo: 'pct' },
    { r: 'bancarizacion_soles', t: 'Bancarización: monto desde el cual se exige medio de pago (S/)', tipo: 'num' },
    { r: 'detraccion_minimo_soles', t: 'Detracción: monto mínimo (S/)', tipo: 'num' }] },
  { id: 'regimen', t: 'Régimen 3ª categoría', app: 'Simulador y Panel', campos: [
    { r: 'nrus.limite_anual_ingresos', t: 'Nuevo RUS: ingresos anuales máximos (S/)', tipo: 'num' }, { r: 'nrus.limite_anual_compras', t: 'Nuevo RUS: compras anuales máximas (S/)', tipo: 'num' },
    { r: 'nrus.activos_fijos_max', t: 'Nuevo RUS: activos fijos máximos (S/)', tipo: 'num' }, { r: 'nrus.establecimientos_max', t: 'Nuevo RUS: establecimientos máximos', tipo: 'num' },
    { r: 'rer.limite_anual_ingresos', t: 'RER: ingresos anuales máximos (S/)', tipo: 'num' }, { r: 'rer.limite_anual_compras', t: 'RER: compras anuales máximas (S/)', tipo: 'num' },
    { r: 'rer.activos_fijos_max', t: 'RER: activos fijos máximos (S/)', tipo: 'num' }, { r: 'rer.trabajadores_por_turno_max', t: 'RER: trabajadores por turno máximos', tipo: 'num' },
    { r: 'rer.tasa_renta', t: 'RER: tasa del impuesto a la renta (sobre ingresos)', tipo: 'pct' },
    { r: 'rmt.limite_uit', t: 'RMT: ingresos máximos (UIT)', tipo: 'num' }, { r: 'rmt.tramo_pago_cuenta_uit', t: 'RMT: tramo del pago a cuenta (UIT)', tipo: 'num' },
    { r: 'rmt.tasa_pago_cuenta_bajo', t: 'RMT: pago a cuenta hasta el tramo', tipo: 'pct' }, { r: 'rmt.tasa_pago_cuenta_minima_alto', t: 'RMT: pago a cuenta mínimo sobre el tramo', tipo: 'pct' },
    { r: 'rg.tasa_renta', t: 'Régimen General: tasa del impuesto a la renta', tipo: 'pct' }, { r: 'rg.pago_cuenta_minimo', t: 'Régimen General: pago a cuenta mínimo', tipo: 'pct' }],
    tablas: [
      { r: 'nrus.categorias', t: 'Nuevo RUS: categorías', cols: [{ k: 'cat', t: 'Categoría', tipo: 'num' }, { k: 'hasta', t: 'Hasta (S/ al mes)', tipo: 'num' }, { k: 'cuota', t: 'Cuota (S/)', tipo: 'num' }] },
      { r: 'rmt.escala', t: 'RMT: escala del impuesto', cols: [{ k: 'hasta_uit', t: 'Hasta (UIT)', tipo: 'num', nulo: true }, { k: 'tasa', t: 'Tasa', tipo: 'pct' }] },
      { r: 'rmt.tramos_libros_uit', t: 'RMT: tramos de libros contables (UIT)', simple: { t: 'Hasta (UIT)', tipo: 'num' } }] },
  { id: 'trabajo', t: 'Rentas 1ª · 4ª · 5ª', app: 'Rentas del trabajo', campos: [
    { r: 'trabajo.deduccion_fija_uit', t: 'Deducción fija (UIT)', tipo: 'num' }, { r: 'trabajo.deduccion_4ta_tasa', t: 'Deducción sobre rentas de 4ª', tipo: 'pct' },
    { r: 'trabajo.deduccion_20pct_4ta_tope_uit', t: 'Tope de la deducción de 4ª (UIT)', tipo: 'num' }, { r: 'trabajo.deduccion_adicional_tope_uit', t: 'Tope de deducciones adicionales (UIT)', tipo: 'num' },
    { r: 'trabajo.retencion_4ta', t: 'Retención de 4ª categoría', tipo: 'pct' },
    { r: 'trabajo.suspension.mensual', t: 'Suspensión de retenciones: ingreso mensual (S/)', tipo: 'num' }, { r: 'trabajo.suspension.anual', t: 'Suspensión de retenciones: ingreso anual (S/)', tipo: 'num' },
    { r: 'trabajo.suspension.directores_mensual', t: 'Suspensión (directores): mensual (S/)', tipo: 'num' }, { r: 'trabajo.suspension.directores_anual', t: 'Suspensión (directores): anual (S/)', tipo: 'num' },
    { r: 'primera_categoria.tasa_efectiva_sobre_renta_bruta', t: '1ª categoría: tasa efectiva sobre la renta bruta', tipo: 'pct' }],
    tablas: [{ r: 'trabajo.escala', t: 'Escala progresiva del impuesto', cols: [{ k: 'hasta_uit', t: 'Hasta (UIT)', tipo: 'num', nulo: true }, { k: 'tasa', t: 'Tasa', tipo: 'pct' }] }] },
  { id: 'capital', t: '2ª categoría · Capital', app: 'Rentas de capital', campos: [
    { r: 'segunda_categoria.deduccion', t: 'Deducción presunta sobre la renta bruta', tipo: 'pct' }, { r: 'segunda_categoria.tasa_renta_neta', t: 'Tasa sobre la renta neta', tipo: 'pct' },
    { r: 'segunda_categoria.tasa_dividendos', t: 'Tasa sobre dividendos', tipo: 'pct' }] },
  { id: 'igv', t: 'Caja e IGV · Compras', app: 'Caja, IGV y Compras', campos: [
    { r: 'credito_fiscal_meses', t: 'Plazo para usar el crédito fiscal (meses desde la emisión)', tipo: 'num' }] },
  { id: 'alertas', t: 'Alertas', app: 'Panel y Obligaciones', campos: [
    { r: 'alertas.umbral_aviso', t: 'Avisar cuando se use este % de un límite', tipo: 'pct' }, { r: 'alertas.umbral_alto', t: 'Alerta alta desde este % del límite', tipo: 'pct' }] },
  { id: 'normas', t: 'Normas de respaldo', app: 'Citas que muestra el informe', tablas: [
    { r: 'catalogo', t: 'Catálogo de normas', cols: [{ k: 'id', t: 'Id', tipo: 'texto' }, { k: 'regla', t: 'Regla', tipo: 'texto' }, { k: 'norma', t: 'Norma', tipo: 'texto' }, { k: 'url', t: 'Enlace', tipo: 'texto' }, { k: 'estado', t: 'Estado', tipo: 'texto' }] }] },
];

const partes = (r) => r.split('.').map((x) => (/^\d+$/.test(x) ? Number(x) : x));
const leer = (o, r) => partes(r).reduce((a, k) => (a == null ? undefined : a[k]), o);
function escribir(o, r, v) { const p = partes(r); const u = p.pop(); const dest = p.reduce((a, k) => a[k], o); dest[u] = v; }
const clonar = (o) => JSON.parse(JSON.stringify(o));
const rd = (n) => Math.round(n * 1e6) / 1e6;
const aVista = (v, tipo) => (v == null ? '' : tipo === 'pct' ? String(rd(v * 100)) : String(v));
function deVista(txt, tipo, nulo) {
  const t = String(txt).trim().replace(',', '.');
  if (t === '') return nulo ? null : NaN;
  const n = Number(t);
  return tipo === 'pct' ? rd(n / 100) : n;
}

/** Diferencias entre dos objetos, como lista de «ruta: antes → después». */
export function diferencias(a, b, ruta = '', salida = []) {
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diferencias(a[k], b[k], ruta ? `${ruta}.${k}` : k, salida);
  } else if (JSON.stringify(a) !== JSON.stringify(b)) salida.push(`${ruta}: ${a === undefined ? '(nuevo)' : JSON.stringify(a)} → ${b === undefined ? '(quitado)' : JSON.stringify(b)}`);
  return salida;
}

/** Editor de reglas por secciones. `deps`: { repo, ctx, accion, btn, recargar, refrescar }. */
export async function editorReglas({ repo, ctx, accion, btn, recargar, refrescar }) {
  const versiones = await repo.reglasPublicadas();
  const anioDe = (v) => Number(String(v.vigente_desde).slice(0, 4));
  const bases = versiones.map((v) => ({ id: `db:${v.version}`, anio: anioDe(v), t: `${anioDe(v)} · versión ${v.version} (publicada)`, v }));
  for (const a of ctx.aniosBase || []) {
    if (bases.some((b) => b.anio === a)) continue; // la publicada en la base reemplaza a la del sitio
    const r = await ctx.leerJson(`js/data/reglas-${a}.json`).catch(() => null);
    if (r) bases.push({ id: `sitio:${a}`, anio: a, t: `${a} · versión ${r.version} (incluida en el sitio)`, v: { version: r.version, vigente_desde: r.vigencia.desde, estado: 'borrador', contenido: r } });
  }
  bases.sort((x, y) => x.anio - y.anio || x.v.version.localeCompare(y.v.version));
  if (!bases.length) return h('div', { class: 'alerta aviso' }, 'No hay reglas base para editar.');
  const selBase = h('select', { 'aria-label': 'Año y versión' }, bases.map((b) => h('option', { value: b.id }, b.t)));
  selBase.value = (bases.find((b) => b.anio === ctx.ejercicio) || bases[bases.length - 1]).id;
  const area = h('div');
  let actual = 'general'; let original = null; let c = null; let meta = null;

  function cargarBase() {
    const b = bases.find((x) => x.id === selBase.value);
    original = clonar(b.v.contenido); c = clonar(b.v.contenido);
    meta = { version: b.v.version, desde: String(b.v.vigente_desde).slice(0, 10), estado: b.v.estado || 'borrador' };
    pintar();
  }

  const entrada = (valor, tipo, nulo, alCambiar, etiqueta) => {
    const i = h('input', { type: tipo === 'texto' ? 'text' : 'text', inputmode: tipo === 'texto' ? 'text' : 'decimal', 'aria-label': etiqueta, value: tipo === 'texto' ? (valor ?? '') : aVista(valor, tipo), placeholder: nulo ? 'sin tope' : '' });
    i.addEventListener('change', () => {
      if (tipo === 'texto') return alCambiar(i.value);
      const n = deVista(i.value, tipo, nulo);
      if (Number.isNaN(n)) { toast('Escribe un número válido.', true); i.value = aVista(valor, tipo); return; }
      alCambiar(n);
    });
    return i;
  };

  function seccion(s) {
    const campos = (s.campos || []).map((f) => campo(`${f.t}${f.tipo === 'pct' ? ' (%)' : ''}`, entrada(leer(c, f.r), f.tipo, false, (n) => escribir(c, f.r, n), f.t)));
    const tablas = (s.tablas || []).map((t) => {
      const cuerpo = h('tbody');
      const pintarFilas = () => {
        cuerpo.replaceChildren(...(leer(c, t.r) || []).map((fila, i) => h('tr', null,
          ...(t.simple ? [h('td', null, entrada(fila, t.simple.tipo, false, (n) => { leer(c, t.r)[i] = n; }, t.simple.t))]
            : t.cols.map((col) => h('td', null, entrada(fila[col.k], col.tipo, col.nulo, (n) => { leer(c, t.r)[i][col.k] = n; }, col.t)))),
          h('td', null, h('button', { type: 'button', class: 'sec', 'aria-label': 'Quitar fila', title: 'Quitar fila', onclick: () => { leer(c, t.r).splice(i, 1); pintarFilas(); } }, icono('trash'))))));
      };
      pintarFilas();
      const nueva = () => { const arr = leer(c, t.r); if (t.simple) arr.push(0); else arr.push(Object.fromEntries(t.cols.map((x) => [x.k, x.tipo === 'texto' ? '' : x.nulo ? null : 0]))); pintarFilas(); };
      return h('div', { class: 'card tablaw' }, h('h3', null, t.t),
        h('table', null, h('thead', null, h('tr', null, (t.simple ? [t.simple.t] : t.cols.map((x) => x.t + (x.tipo === 'pct' ? ' (%)' : ''))).map((x) => h('th', null, x)), h('th', null, ''))), cuerpo),
        h('div', { class: 'fila' }, btn('Agregar fila', nueva, 'sec')));
    });
    return h('div', null, h('p', { class: 'mut' }, `Se usa en: ${s.app}.`), campos.length ? h('div', { class: 'card' }, h('div', { class: 'grid2' }, campos)) : null, tablas);
  }

  function pintar() {
    const s = SECCIONES.find((x) => x.id === actual);
    const tabs = h('div', { class: 'pestanas sub', role: 'tablist' }, SECCIONES.map((x) => h('button', { type: 'button', role: 'tab', class: `pestana${x.id === actual ? ' activa' : ''}`, 'aria-selected': String(x.id === actual), onclick: () => { actual = x.id; pintar(); } }, x.t)));
    const version = h('input', { value: meta.version, maxlength: 20, required: true }); version.addEventListener('change', () => { meta.version = version.value.trim(); });
    const desde = h('input', { type: 'date', value: meta.desde, required: true }); desde.addEventListener('change', () => { meta.desde = desde.value; });
    const estado = h('select', null, ['borrador', 'validado'].map((x) => h('option', { value: x, selected: x === meta.estado }, x))); estado.addEventListener('change', () => { meta.estado = estado.value; });
    const salida = h('div');
    const guardar = async () => {
      try {
        const p = validarReglas(c);
        if (p.length) { salida.replaceChildren(h('div', { class: 'alerta critico' }, h('b', null, 'No se puede guardar'), h('ul', null, p.map((x) => h('li', null, x))))); return; }
        if (!meta.version || !meta.desde) throw new Error('Indica la versión y la fecha «vigente desde».');
        const d = diferencias(original, c);
        if (!d.length && bases.find((x) => x.id === selBase.value).v.version === meta.version) { toast('No hay cambios que guardar.'); return; }
        salida.replaceChildren(h('div', { class: 'card' }, h('b', null, `Cambios (${d.length})`), h('ul', null, d.slice(0, 40).map((x) => h('li', null, x))), d.length > 40 ? h('p', { class: 'mut' }, `…y ${d.length - 40} más.`) : null));
        if (!confirm(`Se guardará la versión ${meta.version} (${meta.estado}) con ${d.length} cambio(s). Los usuarios la recibirán en el próximo minuto. ¿Continuar?`)) return;
        c.version = meta.version; c.vigencia = { ...(c.vigencia || {}), desde: meta.desde };
        await repo.publicarReglas(meta.version, meta.desde, meta.estado, c);
        recargar(); toast('Reglas guardadas. Ya rigen para todos.'); await refrescar();
      } catch (err) { toast(err.message, true); }
    };
    area.replaceChildren(tabs, seccion(s),
      h('div', { class: 'card' }, h('h3', null, 'Guardar'), h('p', { class: 'mut' }, 'Se guarda toda la versión, no solo esta sección. Con el mismo nombre de versión se reemplaza; con otro nombre se crea una versión nueva.'),
        h('div', { class: 'grid2' }, campo('Versión', version), campo('Vigente desde', desde), campo('Estado', estado)),
        h('div', { class: 'fila' }, btn('Revisar cambios y guardar', guardar, '', 'upload')), salida));
  }

  selBase.addEventListener('change', cargarBase);
  cargarBase();
  const anioNuevo = h('input', { type: 'number', min: 2000, max: 2100, value: Math.max(...bases.map((b) => b.anio)) + 1, 'aria-label': 'Año nuevo' });
  const crearAnio = () => {
    const a = Number(anioNuevo.value);
    if (!Number.isInteger(a) || a < 2000 || a > 2100) { toast('Escribe un año válido.', true); return; }
    if (bases.some((b) => b.anio === a)) { toast(`Ya existen reglas de ${a}: elígelas en la lista.`, true); return; }
    const previo = [...bases].filter((b) => b.anio < a).pop() || bases[0];
    const v = { version: `${a}.1`, vigente_desde: `${a}-01-01`, estado: 'borrador', contenido: { ...clonar(previo.v.contenido), version: `${a}.1`, vigencia: { desde: `${a}-01-01`, hasta: `${a}-12-31` } } };
    const op = { id: `nuevo:${a}`, anio: a, t: `${a} · versión nueva (copia de ${previo.anio}, sin guardar)`, v };
    bases.push(op); selBase.append(h('option', { value: op.id }, op.t)); selBase.value = op.id;
    cargarBase(); actual = 'general'; pintar();
    toast(`Año ${a} creado como copia de ${previo.anio}. Actualiza la UIT y lo que haya cambiado, y guarda.`);
  };
  return h('div', null, h('div', { class: 'card' }, h('div', { class: 'grid2' }, campo('Año y versión que editas', selBase),
      campo('Crear un año nuevo', h('div', { class: 'fila' }, anioNuevo, btn('Crear', crearAnio, 'sec', 'edit')))),
    h('p', { class: 'mut' }, 'Cada año tiene sus propias reglas: los usuarios que trabajan con un ejercicio usan las de ese año. Edita por sección, como está organizada la app. Los porcentajes se escriben como porcentaje (18 = 18 %). Al guardar se validan y las fórmulas usan los nuevos valores.')), area);
}

/** Cronograma mensual como tabla de fechas (12 periodos × 7 columnas). */
export async function editorCronograma({ repo, ctx, btn, recargar, refrescar }) {
  const lista = await repo.cronogramasPublicados();
  const bases = lista.map((x) => ({ id: `db:${x.anio}`, t: `${x.anio} (publicado)`, anio: x.anio, c: x.contenido }));
  for (const a of ctx.aniosBase || []) {
    if (bases.some((x) => x.anio === a)) continue;
    const c0 = await ctx.leerJson(`js/data/cronograma-${a}.json`).catch(() => null);
    if (c0) bases.push({ id: `sitio:${a}`, t: `${a} (incluido en el sitio)`, anio: a, c: c0 });
  }
  bases.sort((x, y) => x.anio - y.anio);
  if (!bases.length) return h('div', { class: 'alerta aviso' }, 'No hay cronograma base.');
  const sel = h('select', { 'aria-label': 'Año del cronograma' }, bases.map((b) => h('option', { value: b.id }, b.t)));
  sel.value = (bases.find((b) => b.anio === ctx.ejercicio) || bases[bases.length - 1]).id;
  const anio = h('input', { type: 'number', min: 2020, max: 2100 });
  const fuente = h('input', { maxlength: 200 });
  const cuerpo = h('tbody'); const cab = h('tr'); const salida = h('div');
  let c = null;
  const cargar = () => {
    const b = bases.find((x) => x.id === sel.value);
    c = clonar(b.c); anio.value = b.anio; fuente.value = c.fuente || 'SUNAT';
    cab.replaceChildren(h('th', null, 'Periodo'), ...(c.columnas || []).map((x) => h('th', null, String(x))));
    cuerpo.replaceChildren(...Object.keys(c.periodos).sort().map((p) => h('tr', null, h('th', { scope: 'row' }, p),
      ...c.periodos[p].map((f, i) => { const d = h('input', { type: 'date', value: f, 'aria-label': `${p} columna ${i + 1}` }); d.addEventListener('change', () => { c.periodos[p][i] = d.value; }); return h('td', null, d); }))));
    salida.replaceChildren();
  };
  sel.addEventListener('change', cargar); cargar();
  const anioNuevo = h('input', { type: 'number', min: 2000, max: 2100, value: Math.max(...bases.map((b) => b.anio)) + 1, 'aria-label': 'Año nuevo' });
  // Copia el cronograma más reciente corriendo cada fecha al año nuevo; después se corrigen con las fechas oficiales.
  const mover = (iso, d) => { const [y, m, dd] = iso.split('-').map(Number); const f = new Date(Date.UTC(y + d, m - 1, dd)); return (f.getUTCMonth() !== m - 1 ? new Date(Date.UTC(y + d, m, 0)) : f).toISOString().slice(0, 10); };
  const crearAnio = () => {
    const a = Number(anioNuevo.value);
    if (!Number.isInteger(a) || a < 2000 || a > 2100) { toast('Escribe un año válido.', true); return; }
    if (bases.some((b) => b.anio === a)) { toast(`Ya hay cronograma de ${a}: elígelo en la lista.`, true); return; }
    const previo = [...bases].filter((b) => b.anio < a).pop() || bases[0]; const d = a - previo.anio;
    const nuevo = clonar(previo.c); nuevo.periodos = {};
    for (const [p, fs] of Object.entries(previo.c.periodos)) nuevo.periodos[`${Number(p.slice(0, 4)) + d}${p.slice(4)}`] = fs.map((f) => mover(f, d));
    const op = { id: `nuevo:${a}`, t: `${a} (nuevo, copia de ${previo.anio}, sin guardar)`, anio: a, c: nuevo };
    bases.push(op); sel.append(h('option', { value: op.id }, op.t)); sel.value = op.id; cargar();
    toast(`Cronograma ${a} creado como copia de ${previo.anio}. Corrige las fechas con las oficiales de SUNAT y guarda.`);
  };
  const guardar = async () => {
    try {
      c.fuente = fuente.value.trim() || 'SUNAT';
      const p = validarCronograma(c);
      if (p.length) { salida.replaceChildren(h('div', { class: 'alerta critico' }, h('b', null, 'Cronograma inválido'), h('ul', null, p.slice(0, 12).map((x) => h('li', null, x))))); return; }
      const cambios = diferencias(bases.find((x) => x.id === sel.value).c.periodos, c.periodos).length;
      if (!confirm(`Se guardará el cronograma ${anio.value} (${cambios} fecha(s) cambiada(s)) para todos los usuarios. ¿Continuar?`)) return;
      await repo.publicarCronograma(Number(anio.value), c.fuente, c);
      recargar(); toast('Cronograma guardado. Ya rige para todos.'); await refrescar();
    } catch (err) { toast(err.message, true); }
  };
  return h('div', null, h('div', { class: 'card' }, h('div', { class: 'grid2' }, campo('Año que editas', sel), campo('Fuente', fuente), campo('Crear un año nuevo', h('div', { class: 'fila' }, anioNuevo, btn('Crear', crearAnio, 'sec', 'edit')))),
    h('p', { class: 'mut' }, 'Cada fila es el periodo tributario y cada columna el último dígito del RUC (según el encabezado). Las fechas deben ser posteriores al fin del periodo.')),
    h('div', { class: 'card tablaw' }, h('table', { class: 'cron-grid' }, h('thead', null, cab), cuerpo)),
    h('div', { class: 'fila' }, btn('Validar y guardar', guardar, '', 'upload')), salida);
}
