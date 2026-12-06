import { h } from '../ui.js';
import { icono } from '../icons.js';

// Panel con widgets, al estilo del panel de «build»: rejilla de 12 columnas, anchos 1/4 · 1/3 · 1/2 · 2/3 · Todo,
// arrastrar para reordenar, quitar a una bandeja, gráficos configurables y disposición guardada en el navegador.
const dia = (x) => (x ? String(x).slice(0, 10) : '—');
const fecha = (x) => (x ? String(x).slice(0, 16).replace('T', ' ') : '—');
const CLAVE = 'ledger:admin_panel:v2';
const ANCHOS = { 3: '1/4', 4: '1/3', 6: '1/2', 8: '2/3', 12: 'Todo' };
const SPANS = [3, 4, 6, 8, 12];
const SPANS_GRAFICO = [4, 6, 8, 12];
const NS = 'http://www.w3.org/2000/svg';
const ETQ = { admin_otorgado: 'Administrador otorgado', admin_quitado: 'Administrador quitado', usuario_bloqueado: 'Usuario bloqueado', usuario_desbloqueado: 'Usuario desbloqueado', usuario_eliminado: 'Usuario eliminado',
  reglas_insert: 'Reglas publicadas', reglas_update: 'Reglas editadas', reglas_delete: 'Reglas eliminadas', cronograma_insert: 'Cronograma publicado', cronograma_update: 'Cronograma editado', cronograma_delete: 'Cronograma eliminado',
  anuncio_insert: 'Anuncio publicado', anuncio_update: 'Anuncio editado', anuncio_delete: 'Anuncio eliminado' };
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const TIPOS = [['bar', 'Barras'], ['barh', 'Barras horizontales'], ['line', 'Líneas'], ['doughnut', 'Circular']];

const movimiento = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches && typeof Element.prototype.animate === 'function';
const kpi = (t, v) => h('div', { class: 'kpi-mini' }, h('b', null, String(v ?? '—')), h('span', { class: 'mut' }, t));
const lista = (filas, vacio) => (filas.length ? h('ul', { class: 'lista-w' }, filas) : h('p', { class: 'mut' }, vacio));

// Métricas de los gráficos (cada una devuelve [{ etq, valor }]).
const METRICAS = {
  altas: { t: 'Altas de usuarios por mes', f: (d) => {
    const hoy = new Date(); const out = [];
    for (let i = 5; i >= 0; i--) { const m = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1); out.push({ etq: MESES[m.getMonth()], clave: `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`, valor: 0 }); }
    for (const u of d.us) { const o = out.find((x) => x.clave === String(u.creado_en).slice(0, 7)); if (o) o.valor++; }
    return out; } },
  estado: { t: 'Usuarios por estado', f: (d) => {
    const u = d.us; const bl = u.filter((x) => x.bloqueado).length; const sc = u.filter((x) => !x.bloqueado && !x.confirmado).length; const ad = u.filter((x) => x.es_admin).length;
    return [{ etq: 'Activos', valor: Math.max(0, u.length - bl - sc) }, { etq: 'Sin confirmar', valor: sc }, { etq: 'Bloqueados', valor: bl }, { etq: 'Admins', valor: ad }]; } },
  acciones: { t: 'Acciones de administración por tipo', f: (d) => {
    const m = new Map(); for (const b of d.bit) { const k = String(b.accion).split('_')[0]; m.set(k, (m.get(k) || 0) + 1); }
    const n = { admin: 'Admins', usuario: 'Usuarios', reglas: 'Reglas', cronograma: 'Cronogramas', anuncio: 'Anuncios' };
    return [...m].map(([k, v]) => ({ etq: n[k] || k, valor: v })); } },
  anuncios: { t: 'Anuncios por tipo', f: (d) => ['info', 'aviso', 'importante'].map((n) => ({ etq: n, valor: d.anun.filter((a) => a.nivel === n).length })) },
};

function s(tag, attrs = {}, ...hijos) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  for (const x of hijos) if (x != null) e.append(x);
  return e;
}
/** Dibuja la serie como gráfico SVG (sin librerías ni estilos en línea). */
function dibujar(serie, tipo) {
  const total = serie.reduce((a, x) => a + x.valor, 0);
  if (!serie.length || !total) return h('p', { class: 'mut' }, 'Todavía no hay datos para este gráfico.');
  const max = Math.max(...serie.map((x) => x.valor), 1);
  const svg = s('svg', { viewBox: '0 0 320 170', class: 'grafico', role: 'img', 'aria-label': serie.map((x) => `${x.etq}: ${x.valor}`).join(', ') });
  const txt = (x, y, t, cl = 'gt', ancla = 'middle') => { const e = s('text', { x, y, class: cl, 'text-anchor': ancla }); e.textContent = t; return e; };
  if (tipo === 'bar') {
    const w = 300 / serie.length;
    serie.forEach((x, i) => { const alto = (x.valor / max) * 110; svg.append(s('rect', { x: 10 + i * w + w * 0.15, y: 130 - alto, width: w * 0.7, height: alto, rx: 4, class: `sv sv-${i % 5}` }), txt(10 + i * w + w / 2, 146, x.etq), txt(10 + i * w + w / 2, 124 - alto, x.valor, 'gv')); });
  } else if (tipo === 'barh') {
    const f = 150 / serie.length;
    serie.forEach((x, i) => { const ancho = (x.valor / max) * 170; svg.append(txt(88, 10 + i * f + f * 0.62, x.etq, 'gt', 'end'), s('rect', { x: 94, y: 10 + i * f + f * 0.12, width: ancho, height: f * 0.6, rx: 4, class: `sv sv-${i % 5}` }), txt(98 + ancho, 10 + i * f + f * 0.62, x.valor, 'gv', 'start')); });
  } else if (tipo === 'line') {
    const paso = serie.length > 1 ? 280 / (serie.length - 1) : 0;
    const pts = serie.map((x, i) => [20 + i * paso, 130 - (x.valor / max) * 105]);
    svg.append(s('polyline', { points: pts.map((p) => p.join(',')).join(' '), class: 'sl', fill: 'none', 'stroke-width': 2.5 }));
    pts.forEach((p, i) => svg.append(s('circle', { cx: p[0], cy: p[1], r: 3.5, class: 'sv sv-0' }), txt(p[0], 148, serie[i].etq), txt(p[0], p[1] - 8, serie[i].valor, 'gv')));
  } else {
    const r = 50; const c = 2 * Math.PI * r; let acum = 0;
    svg.append(s('circle', { cx: 80, cy: 85, r, fill: 'none', 'stroke-width': 22, class: 'sd-fondo' }));
    serie.forEach((x, i) => { const largo = (x.valor / total) * c; svg.append(s('circle', { cx: 80, cy: 85, r, fill: 'none', 'stroke-width': 22, class: `sd sd-${i % 5}`, 'stroke-dasharray': `${largo} ${c - largo}`, 'stroke-dashoffset': -acum, transform: 'rotate(-90 80 85)' })); acum += largo; });
    svg.append(txt(80, 90, total, 'gtot'));
    serie.forEach((x, i) => svg.append(s('rect', { x: 165, y: 28 + i * 24, width: 12, height: 12, rx: 3, class: `sv sv-${i % 5}` }), txt(184, 38 + i * 24, `${x.etq} · ${x.valor}`, 'gt', 'start')));
  }
  return svg;
}

const WIDGETS = [
  { id: 'g1', t: 'Gráfico 1', ic: 'layers', span: 8, spans: SPANS_GRAFICO, grafico: { metrica: 'altas', tipo: 'bar' } },
  { id: 'g2', t: 'Gráfico 2', ic: 'layers', span: 4, spans: SPANS_GRAFICO, grafico: { metrica: 'estado', tipo: 'doughnut' } },
  { id: 'usuarios_kpi', t: 'Usuarios', ic: 'users', ir: 'usuarios', span: 6, v: (d) => h('div', { class: 'kpis-w' }, kpi('Registrados', d.res.usuarios), kpi('Confirmados', d.res.confirmados), kpi('Bloqueados', d.res.bloqueados), kpi('Administradores', d.res.administradores)) },
  { id: 'uso', t: 'Uso de la plataforma', ic: 'layers', span: 6, v: (d) => h('div', { class: 'kpis-w' }, kpi('Contribuyentes', d.res.contribuyentes), kpi('Meses registrados', d.res.registros), kpi('Accesos de contador', d.res.membresias_activas)) },
  { id: 'altas', t: 'Últimos registros', ic: 'user', ir: 'usuarios', span: 6, v: (d) => lista(d.us.slice(0, 6).map((u) => h('li', null, h('span', null, u.email || '—'), h('small', { class: 'mut' }, dia(u.creado_en), u.confirmado ? '' : ' · sin confirmar'))), 'Aún no hay usuarios.') },
  { id: 'reglas', t: 'Reglas vigentes', ic: 'file-text', ir: 'reglas', span: 6, v: (d) => {
    const b = d.vers[d.vers.length - 1];
    return d.vers.length ? h('div', null, h('div', { class: 'kpis-w' }, kpi('Versión', b.version), kpi('UIT', b.contenido && b.contenido.uit), kpi('IGV', b.contenido && `${Math.round(b.contenido.tasa_igv * 10000) / 100} %`), kpi('Estado', b.estado)),
      h('p', { class: 'mut' }, `${d.vers.length} versión(es) en la base. Edita UIT, tasas, escalas y plazos por sección.`)) : h('p', { class: 'mut' }, 'No hay reglas en la base: la app usa las del sitio. Entra para crear una versión.'); } },
  { id: 'cronogramas', t: 'Cronogramas', ic: 'calendar', ir: 'cronogramas', span: 4, v: (d) => h('div', null, kpi('En la base', d.res.cronogramas), h('p', { class: 'mut' }, 'Fechas de vencimiento por periodo y dígito de RUC.')) },
  { id: 'anuncios', t: 'Anuncios activos', ic: 'info', ir: 'anuncios', span: 4, v: (d) => {
    const ahora = new Date();
    const vis = d.anun.filter((a) => a.activo && new Date(a.inicia_en) <= ahora && (!a.termina_en || new Date(a.termina_en) > ahora));
    return lista(vis.slice(0, 5).map((a) => h('li', null, h('span', null, a.titulo), h('small', { class: 'mut' }, a.nivel))), 'No hay anuncios visibles. Publica uno para avisar a los usuarios.'); } },
  { id: 'atajos', t: 'Accesos rápidos', ic: 'edit', span: 4, v: () => h('div', { class: 'atajos' },
    [['reglas', 'Editar reglas'], ['anuncios', 'Nuevo anuncio'], ['usuarios', 'Gestionar usuarios'], ['acceso', 'Mi acceso']].map(([id, tx]) => h('a', { href: `#/admin?t=${id}`, class: 'sec boton-enlace' }, tx))) },
  { id: 'actividad', t: 'Actividad reciente', ic: 'list', ir: 'bitacora', span: 12, v: (d) => lista(d.bit.slice(0, 8).map((b) => h('li', null, h('span', null, ETQ[b.accion] || b.accion, b.objetivo ? ` · ${b.objetivo}` : ''), h('small', { class: 'mut' }, fecha(b.en)))), 'Todavía no hay acciones registradas.') },
];
const spansDe = (w) => w.spans || SPANS;

function estadoInicial() {
  const r = { items: WIDGETS.map((w) => ({ id: w.id, span: w.span })), ocultos: [], graficos: Object.fromEntries(WIDGETS.filter((w) => w.grafico).map((w) => [w.id, { ...w.grafico }])) };
  let g = null;
  try { g = JSON.parse(localStorage.getItem(CLAVE)); } catch { /* sin almacenamiento */ }
  if (!g || g.v !== 2 || !Array.isArray(g.items)) return r;
  const def = (id) => WIDGETS.find((w) => w.id === id);
  const items = g.items.filter((x) => def(x.id) && spansDe(def(x.id)).includes(Number(x.span))).map((x) => ({ id: x.id, span: Number(x.span) }));
  const ocultos = (g.ocultos || []).filter((id) => def(id) && !items.some((x) => x.id === id));
  for (const w of WIDGETS) if (!items.some((x) => x.id === w.id) && !ocultos.includes(w.id)) items.push({ id: w.id, span: w.span });
  const graficos = { ...r.graficos };
  for (const [k, v] of Object.entries(g.graficos || {})) if (graficos[k] && METRICAS[v.metrica] && TIPOS.some((t) => t[0] === v.tipo)) graficos[k] = { metrica: v.metrica, tipo: v.tipo };
  return { items, ocultos, graficos };
}

/** Panel de administración con widgets editables. */
export async function panelAdmin({ repo }) {
  const seguro = async (f, defecto) => { try { return await f(); } catch { return defecto; } };
  const [res, us, bit, anun, vers] = await Promise.all([
    seguro(() => repo.adminResumen(), {}), seguro(() => repo.adminUsuarios(), []), seguro(() => repo.adminBitacora(100), []),
    seguro(() => repo.adminAnuncios(), []), seguro(() => repo.reglasPublicadas(), []),
  ]);
  const datos = { res, us, bit, anun, vers };
  const est = estadoInicial();
  const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify({ v: 2, ...est })); } catch { /* sin almacenamiento */ } };
  const raiz = h('div', { class: 'dash' });
  const grid = h('div', { class: 'w-grid' });
  const bandeja = h('div', { class: 'widget-tray' }, h('p', { class: 'tray-title' }, 'Widgets disponibles (pulsa para agregar)'), h('div', { class: 'tray-list' }));
  const els = new Map();

  const sincronizar = () => { // el estado sigue al orden real del DOM
    est.items = [...grid.children].filter((n) => n.dataset.widget).map((n) => ({ id: n.dataset.widget, span: Number(n.dataset.span) }));
    guardar();
  };
  function flip(mutar) {
    const antes = new Map([...grid.children].map((n) => [n, n.getBoundingClientRect()]));
    mutar();
    if (!movimiento()) return;
    for (const n of grid.children) {
      const p = antes.get(n); if (!p || n.classList.contains('is-dragging')) continue;
      const a = n.getBoundingClientRect(); const dx = p.left - a.left; const dy = p.top - a.top;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) n.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.3,0.7,0.2,1)' });
    }
  }
  function pintarBandeja() {
    const lista_ = bandeja.querySelector('.tray-list');
    lista_.replaceChildren(...(est.ocultos.length ? est.ocultos.map((id) => { const w = WIDGETS.find((x) => x.id === id);
      return h('button', { type: 'button', class: 'tray-chip', onclick: () => agregar(id) }, icono(w.ic), w.t, '+'); }) : [h('span', { class: 'mut' }, 'Todos los widgets ya están en el panel.')]));
  }
  function agregar(id) {
    est.ocultos = est.ocultos.filter((x) => x !== id);
    const el = els.get(id); flip(() => grid.append(el)); sincronizar(); pintarBandeja();
    if (movimiento()) el.animate([{ opacity: 0, transform: 'scale(0.6) rotate(-2deg)' }, { opacity: 1, transform: 'scale(1.05)', offset: 0.6 }, { opacity: 1, transform: 'scale(1)' }], { duration: 600, easing: 'ease-out' });
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function quitar(el) {
    const hecho = () => { flip(() => el.remove()); est.ocultos.push(el.dataset.widget); sincronizar(); pintarBandeja(); };
    if (!movimiento()) return hecho();
    const a = el.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.7)' }], { duration: 280, easing: 'ease-in', fill: 'forwards' });
    a.onfinish = () => { hecho(); a.cancel(); };
  }
  function mover(el, d) {
    const l = [...grid.children]; const j = l.indexOf(el) + d; if (j < 0 || j >= l.length) return;
    flip(() => (d < 0 ? grid.insertBefore(el, l[j]) : grid.insertBefore(el, l[j].nextSibling))); sincronizar();
  }
  const pintarGrafico = (id, cuerpo) => { const c = est.graficos[id]; cuerpo.replaceChildren(dibujar(METRICAS[c.metrica].f(datos), c.tipo)); };

  function crear(w) {
    const span = (est.items.find((x) => x.id === w.id) || { span: w.span }).span;
    const el = h('section', { class: 'widget', 'data-widget': w.id, 'data-span': String(span), 'aria-label': w.t });
    const barra = h('div', { class: 'widget-edit-bar' }, h('span', { class: 'grip', 'aria-hidden': 'true' }, '⋮⋮'), h('span', { class: 'wtitle' }, w.t),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Mover antes', title: 'Mover antes', onclick: () => mover(el, -1) }, '‹'),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Mover después', title: 'Mover después', onclick: () => mover(el, 1) }, '›'),
      h('span', { class: 'size-seg', role: 'group', 'aria-label': 'Ancho del widget' }, spansDe(w).map((n) => h('button', { type: 'button', 'data-span': String(n), class: String(n) === el.dataset.span ? 'on' : '', title: `Ancho ${ANCHOS[n]}`, onclick: () => {
        flip(() => { el.dataset.span = String(n); }); barra.querySelectorAll('.size-seg button').forEach((b) => b.classList.toggle('on', b.dataset.span === String(n))); sincronizar(); } }, ANCHOS[n]))),
      h('button', { type: 'button', class: 'icon-btn danger', 'aria-label': 'Quitar widget', title: 'Quitar del panel', onclick: () => quitar(el) }, '×'));
    barra.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) iniciarArrastre(el, e); });
    const cuerpo = h('div', { class: 'widget-body' });
    const cab = h('div', { class: 'widget-head' }, h('h3', null, icono(w.ic), w.t), w.ir ? h('a', { href: `#/admin?t=${w.ir}`, class: 'w-ir' }, 'Abrir') : null);
    el.append(barra);
    if (w.grafico) {
      const c = est.graficos[w.id];
      const selM = h('select', { 'aria-label': 'Datos del gráfico' }, Object.entries(METRICAS).map(([k, m]) => h('option', { value: k, selected: k === c.metrica }, m.t)));
      const selT = h('select', { 'aria-label': 'Tipo de gráfico' }, TIPOS.map(([k, t]) => h('option', { value: k, selected: k === c.tipo }, t)));
      const cambio = () => { est.graficos[w.id] = { metrica: selM.value, tipo: selT.value }; guardar(); pintarGrafico(w.id, cuerpo); tit.textContent = METRICAS[selM.value].t; };
      selM.addEventListener('change', cambio); selT.addEventListener('change', cambio);
      const tit = h('small', { class: 'mut' }, METRICAS[c.metrica].t);
      el.append(h('div', { class: 'widget-head' }, h('h3', null, icono(w.ic), 'Gráfico ', tit)), h('div', { class: 'grafico-cfg' }, selM, selT), cuerpo);
      pintarGrafico(w.id, cuerpo);
    } else { cuerpo.append(w.v(datos)); el.append(cab, cuerpo); }
    return el;
  }

  // ---- arrastrar y soltar (puntero) ----
  let arrastre = null;
  function iniciarArrastre(el, e) { arrastre = { el, id: e.pointerId, x0: e.clientX, y0: e.clientY, activo: false, fantasma: null }; }
  function reubicar(x, y) {
    const { el } = arrastre; const otros = [...grid.children].filter((n) => n !== el);
    if (!otros.length) return;
    const objetivo = otros.find((n) => { const r = n.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
    let ref;
    if (objetivo) { const r = objetivo.getBoundingClientRect(); const ancho = r.width < grid.getBoundingClientRect().width * 0.9; ref = (ancho ? x < r.left + r.width / 2 : y < r.top + r.height / 2) ? objetivo : objetivo.nextSibling; }
    else if (y > otros[otros.length - 1].getBoundingClientRect().bottom) ref = null; else return;
    if (ref === el || ref === el.nextSibling) return;
    flip(() => grid.insertBefore(el, ref));
  }
  document.addEventListener('pointermove', (e) => {
    if (!arrastre || e.pointerId !== arrastre.id || !raiz.isConnected) return;
    if (!arrastre.activo) {
      if (Math.hypot(e.clientX - arrastre.x0, e.clientY - arrastre.y0) < 6) return;
      arrastre.activo = true; arrastre.el.classList.add('is-dragging');
      arrastre.fantasma = h('div', { class: 'drag-ghost' }, arrastre.el.dataset.widget === 'g1' || arrastre.el.dataset.widget === 'g2' ? 'Gráfico' : arrastre.el.getAttribute('aria-label')); document.body.append(arrastre.fantasma); raiz.classList.add('is-dragging-active');
    }
    arrastre.fantasma.style.left = `${e.clientX}px`; arrastre.fantasma.style.top = `${e.clientY}px`;
    reubicar(e.clientX, e.clientY);
    if (e.clientY < 90) window.scrollBy(0, -14); else if (e.clientY > window.innerHeight - 90) window.scrollBy(0, 14);
  });
  const soltar = (e) => {
    if (!arrastre || e.pointerId !== arrastre.id) return;
    const a = arrastre; arrastre = null;
    if (a.activo) { a.el.classList.remove('is-dragging'); a.fantasma.remove(); raiz.classList.remove('is-dragging-active'); sincronizar(); }
  };
  document.addEventListener('pointerup', soltar); document.addEventListener('pointercancel', soltar);

  for (const w of WIDGETS) els.set(w.id, crear(w));
  for (const x of est.items) grid.append(els.get(x.id));
  pintarBandeja();
  const btnEditar = h('button', { type: 'button', class: 'sec', onclick: () => {
    const on = raiz.classList.toggle('is-editing'); btnEditar.replaceChildren(icono('edit'), on ? 'Listo' : 'Editar panel'); btnEditar.classList.toggle('sec', !on);
    if (on && movimiento()) [...grid.children].forEach((n, i) => n.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.965)', offset: 0.35 }, { transform: 'scale(1.012)', offset: 0.7 }, { transform: 'scale(1)' }], { duration: 520, delay: i * 40, easing: 'ease-out' }));
  } }, icono('edit'), 'Editar panel');
  const restablecer = h('button', { type: 'button', class: 'sec w-reset', onclick: () => { localStorage.removeItem(CLAVE); location.reload(); } }, 'Restablecer');
  raiz.append(h('div', { class: 'fila w-barra' }, btnEditar, restablecer), bandeja, grid,
    h('p', { class: 'mut' }, 'Solo conteos y datos de la plataforma: los datos tributarios de los usuarios no se muestran. Arrastra los widgets desde su barra, cambia su ancho o quítalos; la disposición se guarda en este navegador.'));
  return raiz;
}
