// Panel personalizable: widgets que se reordenan arrastrando, cambian de ancho, se quitan a una bandeja y se vuelven a agregar.
// La distribución se guarda en este navegador (por contribuyente). No se guarda ningún dato financiero en ella.
import { h, toast } from '../ui.js';
import { icono } from '../icons.js';
import { cargarAnalisis, cargarGestion } from './comun.js';
import { WIDGETS, VISIBLES, GRAFICOS_DEFECTO, TIPOS, construirMetricas, cuerpos } from './panel-widgets.js';
import { dibujarMetrica } from './graficos.js';

const ANCHO = { 3: '1/4', 4: '1/3', 6: '1/2', 8: '2/3', 12: 'Todo' };
const reducido = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const anima = () => !reducido() && typeof Element.prototype.animate === 'function';
const REBOTE = 'cubic-bezier(0.23, 1, 0.32, 1)';

export async function vistaPanel(ctx) {
  if (ctx.panelAbort) ctx.panelAbort.abort();
  const ac = new AbortController(); ctx.panelAbort = ac;
  const sig = { signal: ac.signal };
  const hoy = new Date();
  const { registros, perfil, res } = await cargarAnalisis(ctx, hoy);
  const { obligaciones, vencs, avisos } = await cargarGestion(ctx, hoy);
  const compras = await ctx.repo.listarCompras(ctx.actual.id);
  const metricas = construirMetricas({ res, ejercicio: ctx.ejercicio });
  const contenido = cuerpos({ ctx, res, perfil, registros, obligaciones, vencs, avisos, compras, hoy });
  const CLAVE = `ledger:panel:v1:${ctx.actual.id}`;
  const config = JSON.parse(JSON.stringify(GRAFICOS_DEFECTO));
  let editando = false;

  // ---------------------------------------------------------------- construcción de widgets
  const spansDe = (w) => w.dataset.spans.split(',');
  const widgets = {};
  for (const [id, m] of Object.entries(WIDGETS)) {
    const w = h('section', { class: 'widget', 'data-widget': id, 'data-title': m.titulo, 'data-icon': m.icono, 'data-spans': m.spans, 'data-span': m.span, 'data-chart': m.chart ? '1' : null });
    if (m.chart) {
      w.append(
        h('div', { class: 'widget-head' }, h('div', null, h('h3', { class: 'chart-title' }), h('small', { class: 'chart-note' })),
          h('button', { type: 'button', class: 'icon-btn chart-cfg-btn', 'aria-label': 'Configurar gráfico', 'aria-expanded': 'false', title: 'Configurar gráfico' }, icono('sliders'))),
        h('div', { class: 'chart-config' }),
        h('div', { class: 'widget-body' }, h('div', { class: 'chart-box' })));
    } else {
      w.append(h('div', { class: 'widget-head' }, h('div', null, h('h3', null, h('span', { class: 'wicon' }, icono(m.icono)), ' ', m.titulo))),
        h('div', { class: 'widget-body' }, contenido[id]));
    }
    widgets[id] = w;
  }

  const grid = h('div', { class: 'dash-grid', id: 'dashGrid' });
  const store = h('div', { hidden: true });
  const tray = h('div', { class: 'tray-list' });
  const btnEditar = h('button', { type: 'button', class: 'btn sec', 'aria-pressed': 'false' }, h('span', null, 'Editar panel'));
  const btnListo = h('button', { type: 'button' }, 'Listo');
  const btnReset = h('button', { type: 'button', class: 'sec' }, 'Restablecer');
  const dash = h('div', { class: 'dash' },
    h('section', { class: 'page-head' }, h('div', null, h('h1', null, 'Panel'), h('p', { class: 'mut' }, `${ctx.actual.nombre} · ejercicio ${ctx.ejercicio}. Personaliza qué ves y dónde.`)), btnEditar),
    h('div', { class: 'dash-toolbar', role: 'region', 'aria-label': 'Edición del panel' }, h('span', { class: 'ind' }, icono('move'), ' Arrastra los widgets para reordenarlos, cambia su ancho o quítalos.'), h('span', { class: 'spacer' }), btnReset, btnListo),
    h('div', { class: 'widget-tray', 'aria-live': 'polite' }, h('p', { class: 'tray-title' }, 'Widgets disponibles ', h('span', { class: 'mut' }, '— arrástralos al panel o haz clic para agregarlos')), tray),
    grid, store);

  VISIBLES.forEach((id) => grid.append(widgets[id]));
  Object.keys(WIDGETS).filter((id) => !VISIBLES.includes(id)).forEach((id) => store.append(widgets[id]));

  const todos = () => Object.values(widgets);
  const visibles = () => [...grid.querySelectorAll(':scope > .widget')];
  const ocultos = () => [...store.querySelectorAll(':scope > .widget')];

  // ---------------------------------------------------------------- animaciones
  function aparecer(w) {
    if (!anima()) return;
    w.animate([{ opacity: 0, transform: 'scale(0.6) rotate(-2deg)' }, { opacity: 1, transform: 'scale(1.05) rotate(0.6deg)', offset: 0.6 }, { opacity: 1, transform: 'scale(1)' }], { duration: 650, easing: 'ease-out' });
  }
  function rebotarEdicion(entrando) {
    if (!anima()) return;
    visibles().forEach((w, i) => {
      w.animate([{ transform: 'scale(1)' }, { transform: entrando ? 'scale(0.965)' : 'scale(1.02)', offset: 0.35 }, { transform: entrando ? 'scale(1.012)' : 'scale(0.995)', offset: 0.7 }, { transform: 'scale(1)' }], { duration: 560, delay: i * 45, easing: 'ease-out' });
      const barra = w.querySelector('.widget-edit-bar');
      if (entrando && barra) barra.animate([{ opacity: 0, transform: 'translateY(-12px)' }, { opacity: 1, transform: 'translateY(2px)', offset: 0.7 }, { opacity: 1, transform: 'none' }], { duration: 480, delay: 80 + i * 45, easing: 'ease-out', fill: 'backwards' });
    });
  }
  /** Anima el reacomodo (técnica FLIP) alrededor de un cambio del DOM. */
  function animarCambio(mutar) {
    const antes = new Map(); visibles().forEach((w) => antes.set(w, w.getBoundingClientRect()));
    mutar();
    if (reducido()) return;
    visibles().forEach((w) => {
      const p = antes.get(w); if (!p || w.classList.contains('is-dragging')) return;
      const a = w.getBoundingClientRect(); const dx = p.left - a.left; const dy = p.top - a.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      w.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)' });
    });
  }

  // ---------------------------------------------------------------- persistencia
  function guardar() {
    const estado = { v: 1, items: visibles().map((w) => ({ id: w.dataset.widget, span: w.dataset.span })), ocultos: ocultos().map((w) => w.dataset.widget), graficos: config };
    try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch { /* sin almacenamiento */ }
  }
  function aplicarGuardado() {
    let estado;
    try { estado = JSON.parse(localStorage.getItem(CLAVE)); } catch { return; }
    if (!estado || estado.v !== 1 || !Array.isArray(estado.items)) return;
    const conocidos = new Set();
    estado.items.forEach((it) => {
      const w = widgets[it.id]; if (!w) return;
      conocidos.add(it.id);
      if (spansDe(w).includes(String(it.span))) w.dataset.span = String(it.span);
      grid.append(w);
    });
    (estado.ocultos || []).forEach((id) => { if (widgets[id]) { conocidos.add(id); store.append(widgets[id]); } });
    // Widgets nuevos que el usuario aún no conocía: se quedan donde los dejó el orden por defecto.
    visibles().forEach((w) => { if (!conocidos.has(w.dataset.widget) && !VISIBLES.includes(w.dataset.widget)) store.append(w); });
    if (estado.graficos) for (const k of Object.keys(config)) { const g = estado.graficos[k]; if (g && metricas[g.metrica] && TIPOS.some((t) => t.id === g.tipo)) config[k] = { tipo: g.tipo, metrica: g.metrica }; }
  }

  // ---------------------------------------------------------------- barra de edición
  function decorar(w) {
    const botones = spansDe(w).map((s) => h('button', { type: 'button', 'data-span': s, title: `Ancho ${ANCHO[s]}` }, ANCHO[s]));
    const barra = h('div', { class: 'widget-edit-bar' },
      h('span', { class: 'grip', 'aria-hidden': 'true' }, icono('grip')), h('span', { class: 'wtitle' }, w.dataset.title),
      h('button', { type: 'button', class: 'icon-btn', 'data-mover': '-1', 'aria-label': 'Mover antes', title: 'Mover antes' }, icono('chevron-left')),
      h('button', { type: 'button', class: 'icon-btn', 'data-mover': '1', 'aria-label': 'Mover después', title: 'Mover después' }, icono('chevron-right')),
      h('span', { class: 'size-seg', role: 'group', 'aria-label': 'Ancho del widget' }, botones),
      h('button', { type: 'button', class: 'icon-btn danger', 'data-quitar': '1', 'aria-label': 'Quitar widget', title: 'Quitar del panel' }, icono('x')));
    w.insertBefore(barra, w.firstChild); marcarAncho(w);
  }
  const marcarAncho = (w) => w.querySelectorAll('.size-seg button').forEach((b) => b.classList.toggle('on', b.dataset.span === w.dataset.span));
  function cambiarAncho(w, span) { animarCambio(() => { w.dataset.span = span; }); marcarAncho(w); guardar(); }
  function mover(w, delta) {
    const l = visibles(); const i = l.indexOf(w); const j = i + delta;
    if (j < 0 || j >= l.length) return;
    animarCambio(() => { if (delta < 0) grid.insertBefore(w, l[j]); else grid.insertBefore(w, l[j].nextSibling); });
    guardar();
  }
  function quitar(w) {
    const fin = () => { animarCambio(() => store.append(w)); pintarBandeja(); guardar(); };
    if (!anima()) { fin(); return; }
    const a = w.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.95)' }], { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' });
    a.onfinish = () => { fin(); a.cancel(); };
  }
  function agregar(w, abrirConfig) {
    animarCambio(() => grid.append(w)); aparecer(w); pintarBandeja(); guardar();
    w.scrollIntoView({ behavior: reducido() ? 'auto' : 'smooth', block: 'nearest' });
    if (abrirConfig && w.dataset.chart) alternarConfig(w, true);
  }

  // ---------------------------------------------------------------- bandeja
  function pintarBandeja() {
    const l = ocultos();
    tray.replaceChildren(...(l.length ? l.map((w, i) => {
      const chip = h('button', { type: 'button', class: 'tray-chip', 'data-id': w.dataset.widget }, icono(w.dataset.icon), h('span', null, w.dataset.title), icono('plus'));
      chip.style.setProperty('--k', i);
      return chip;
    }) : [h('span', { class: 'tray-empty' }, 'Todos los widgets ya están en el panel.')]));
  }

  // ---------------------------------------------------------------- arrastrar y soltar
  let arrastre = null;
  const crearFantasma = (w) => { const g = h('div', { class: 'drag-ghost' }, icono(w.dataset.icon), h('span', null, w.dataset.title)); document.body.append(g); return g; };
  const iniciarArrastre = (w, ev, desdeBandeja) => { arrastre = { w, id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, activo: false, desdeBandeja, fantasma: null }; };
  const dentroDeGrid = (x, y) => { const r = grid.getBoundingClientRect(); return x >= r.left - 40 && x <= r.right + 40 && y >= r.top - 40 && y <= r.bottom + 140; };
  function reubicar(x, y) {
    const w = arrastre.w; const l = visibles().filter((o) => o !== w);
    if (w.parentNode !== grid) { animarCambio(() => grid.append(w)); w.classList.add('is-dragging'); }
    if (!l.length) return;
    const objetivo = l.find((o) => { const r = o.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
    let ref;
    if (objetivo) {
      const rr = objetivo.getBoundingClientRect(); const angosto = rr.width < grid.getBoundingClientRect().width * 0.9;
      const antes = angosto ? x < rr.left + rr.width / 2 : y < rr.top + rr.height / 2;
      ref = antes ? objetivo : objetivo.nextSibling;
    } else {
      const ultimo = l[l.length - 1].getBoundingClientRect();
      if (y > ultimo.bottom) ref = null; else return;
    }
    if (ref === w || (ref === w.nextSibling && w.parentNode === grid)) return;
    animarCambio(() => grid.insertBefore(w, ref));
  }
  document.addEventListener('pointermove', (ev) => {
    if (!arrastre || ev.pointerId !== arrastre.id) return;
    if (!arrastre.activo) {
      if (Math.hypot(ev.clientX - arrastre.x0, ev.clientY - arrastre.y0) < 6) return;
      arrastre.activo = true; arrastre.fantasma = crearFantasma(arrastre.w); dash.classList.add('is-dragging-active');
      if (!arrastre.desdeBandeja) arrastre.w.classList.add('is-dragging');
    }
    arrastre.fantasma.style.left = `${ev.clientX}px`; arrastre.fantasma.style.top = `${ev.clientY}px`;
    if (dentroDeGrid(ev.clientX, ev.clientY)) reubicar(ev.clientX, ev.clientY);
    else if (arrastre.desdeBandeja && arrastre.w.parentNode === grid) { animarCambio(() => store.append(arrastre.w)); arrastre.w.classList.remove('is-dragging'); }
    if (ev.clientY < 90) window.scrollBy(0, -14); else if (ev.clientY > window.innerHeight - 90) window.scrollBy(0, 14);
  }, sig);
  function terminar(ev, cancelado) {
    if (!arrastre || ev.pointerId !== arrastre.id) return;
    const a = arrastre; arrastre = null;
    if (!a.activo) { if (a.desdeBandeja) agregar(a.w, true); return; }
    if (a.fantasma) a.fantasma.remove();
    dash.classList.remove('is-dragging-active'); a.w.classList.remove('is-dragging');
    if (cancelado && a.desdeBandeja && a.w.parentNode === grid) store.append(a.w);
    pintarBandeja(); guardar();
    if (a.desdeBandeja && a.w.parentNode === grid) { aparecer(a.w); if (a.w.dataset.chart) alternarConfig(a.w, true); }
  }
  document.addEventListener('pointerup', (ev) => terminar(ev, false), sig);
  document.addEventListener('pointercancel', (ev) => terminar(ev, true), sig);
  document.addEventListener('dragstart', (ev) => { if (arrastre) ev.preventDefault(); }, sig);

  grid.addEventListener('pointerdown', (ev) => {
    if (!editando || ev.button > 0) return;
    const barra = ev.target.closest('.widget-edit-bar');
    if (!barra || ev.target.closest('button')) return;
    iniciarArrastre(barra.closest('.widget'), ev, false); ev.preventDefault();
  });
  tray.addEventListener('pointerdown', (ev) => {
    if (ev.button > 0) return;
    const chip = ev.target.closest('.tray-chip'); if (!chip) return;
    iniciarArrastre(widgets[chip.dataset.id], ev, true); ev.preventDefault();
  });
  tray.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    const chip = ev.target.closest('.tray-chip'); if (!chip) return;
    ev.preventDefault(); agregar(widgets[chip.dataset.id], true);
  });
  grid.addEventListener('click', (ev) => {
    const w = ev.target.closest('.widget'); if (!w) return;
    const btn = ev.target.closest('.widget-edit-bar button');
    if (btn) {
      if (btn.dataset.quitar) quitar(w); else if (btn.dataset.mover) mover(w, parseInt(btn.dataset.mover, 10)); else if (btn.dataset.span) cambiarAncho(w, btn.dataset.span);
      return;
    }
    if (ev.target.closest('.chart-cfg-btn')) alternarConfig(w);
  });

  function fijarEdicion(v) {
    editando = v; dash.classList.toggle('is-editing', v); btnEditar.setAttribute('aria-pressed', v ? 'true' : 'false');
    btnEditar.firstChild.textContent = v ? 'Editando…' : 'Editar panel';
    rebotarEdicion(v);
    if (v) pintarBandeja(); else dash.querySelectorAll('.chart-config.is-open').forEach((c) => c.classList.remove('is-open'));
  }
  btnEditar.addEventListener('click', () => fijarEdicion(!editando));
  btnListo.addEventListener('click', () => { fijarEdicion(false); btnEditar.focus(); toast('Panel guardado en este navegador.'); });
  btnReset.addEventListener('click', () => {
    if (!confirm('¿Restablecer el panel a su distribución original?')) return;
    try { localStorage.removeItem(CLAVE); } catch { /* nada */ }
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });

  // ---------------------------------------------------------------- gráficos configurables
  const validas = (tipo) => Object.keys(metricas).filter((k) => !(tipo === 'doughnut' && metricas[k].multi));
  function construirConfig(w) {
    const id = w.dataset.widget; const panel = w.querySelector('.chart-config');
    const selTipo = h('select', { id: `tipo-${id}` }, TIPOS.map((t) => h('option', { value: t.id }, t.texto)));
    const selMet = h('select', { id: `met-${id}` });
    panel.replaceChildren(h('div', null, h('label', { for: selTipo.id }, 'Tipo de gráfico'), selTipo), h('div', null, h('label', { for: selMet.id }, 'Estadística'), selMet));
    const llenar = () => {
      let actual = config[id].metrica;
      selMet.replaceChildren(...validas(config[id].tipo).map((k) => h('option', { value: k }, metricas[k].titulo)));
      if (!metricas[actual] || (config[id].tipo === 'doughnut' && metricas[actual].multi)) { actual = selMet.options[0].value; config[id].metrica = actual; }
      selMet.value = actual;
    };
    selTipo.value = config[id].tipo; llenar();
    selTipo.addEventListener('change', () => { config[id].tipo = selTipo.value; llenar(); dibujar(w); guardar(); });
    selMet.addEventListener('change', () => { config[id].metrica = selMet.value; dibujar(w); guardar(); });
  }
  // La ventana de ajustes flota sobre el widget: se cierra al tocar fuera o con Escape.
  const cerrarConfigs = (fuera) => dash.querySelectorAll('.chart-config.is-open').forEach((p) => {
    if (fuera && (p.contains(fuera) || fuera.closest('.chart-cfg-btn'))) return;
    p.classList.remove('is-open'); const b = p.closest('.widget').querySelector('.chart-cfg-btn'); if (b) b.setAttribute('aria-expanded', 'false');
  });
  document.addEventListener('pointerdown', (ev) => cerrarConfigs(ev.target), sig);
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') cerrarConfigs(null); }, sig);
  function alternarConfig(w, forzar) {
    const panel = w.querySelector('.chart-config');
    const abrir = typeof forzar === 'boolean' ? forzar : !panel.classList.contains('is-open');
    panel.classList.toggle('is-open', abrir); w.querySelector('.chart-cfg-btn').setAttribute('aria-expanded', abrir ? 'true' : 'false');
    if (abrir) { const s = panel.querySelector('select'); if (s) s.focus({ preventScroll: true }); }
  }
  function dibujar(w) {
    const cfg = config[w.dataset.widget]; const m = metricas[cfg.metrica]; if (!m) return;
    w.querySelector('.chart-title').textContent = m.titulo; w.querySelector('.chart-note').textContent = m.nota;
    const caja = w.querySelector('.chart-box');
    const hay = m.labels.length && m.series.some((s) => s.datos.some((v) => v > 0));
    caja.replaceChildren(hay ? dibujarMetrica(cfg.tipo, m) : h('div', { class: 'chart-empty' }, 'Aún no hay datos para mostrar.'));
  }

  // ---------------------------------------------------------------- inicio
  aplicarGuardado();
  todos().forEach((w) => { decorar(w); if (w.dataset.chart) { construirConfig(w); dibujar(w); } });
  pintarBandeja();
  return dash;
}
