import { icono } from './icons.js';
// Ayudantes de interfaz. Todo el texto se inserta con textContent/createTextNode: nunca innerHTML con datos.
export function h(tag, props, ...hijos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'value') el.value = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  const add = (x) => {
    if (x == null || x === false) return;
    if (Array.isArray(x)) x.forEach(add);
    else el.append(x instanceof Node ? x : document.createTextNode(String(x)));
  };
  hijos.forEach(add);
  return el;
}

const fmtMoneda = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });
export const soles = (n) => fmtMoneda.format(Number(n) || 0);
export const pct = (n) => `${Math.round((Number(n) || 0) * 100)}%`;
export const fechaLarga = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};
export const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
export const nombrePeriodo = (p) => { const [y, m] = p.split('-').map(Number); return `${MESES[m - 1]} ${y}`; };

export function toast(texto, mal = false) {
  const t = h('div', { class: `toast${mal ? ' mal' : ''}`, role: 'status' }, texto);
  document.body.append(t);
  setTimeout(() => t.remove(), mal ? 6000 : 3000);
}

/** Envuelve un campo de contraseña con un botón de ojo para mostrarla u ocultarla. */
function conOjo(input) {
  const ojo = h('button', { type: 'button', class: 'ojo', 'aria-label': 'Mostrar contraseña', 'aria-pressed': 'false', title: 'Mostrar contraseña' }, icono('eye'));
  ojo.addEventListener('click', () => {
    const ver = input.type === 'password';
    input.type = ver ? 'text' : 'password';
    ojo.replaceChildren(icono(ver ? 'eye-off' : 'eye'));
    ojo.setAttribute('aria-pressed', String(ver));
    const txt = ver ? 'Ocultar contraseña' : 'Mostrar contraseña';
    ojo.setAttribute('aria-label', txt); ojo.title = txt;
    input.focus();
  });
  return h('div', { class: 'clave-wrap' }, input, ojo);
}

export function campo(etiqueta, input, ayuda) {
  const control = input && input.tagName === 'INPUT' && input.type === 'password' ? conOjo(input) : input;
  return h('div', null, h('label', null, etiqueta, ayuda ? h('span', { class: 'ayuda' }, ayuda) : null), control);
}

export function alerta(a) {
  return h('div', { class: `alerta ${a.nivel}`, role: a.nivel === 'critico' ? 'alert' : null }, h('b', null, a.titulo), a.detalle);
}

// Agrupa avisos con el mismo texto (p. ej. varias declaraciones vencidas) en un solo aviso con lista.
export function alertasAgrupadas(avisos) {
  const grupos = new Map();
  for (const a of avisos) { const k = `${a.nivel}|${a.detalle}`; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(a); }
  return [...grupos.values()].map((g) => g.length === 1 ? alerta(g[0])
    : h('div', { class: `alerta ${g[0].nivel}`, role: g[0].nivel === 'critico' ? 'alert' : null }, h('b', null, `${g.length} avisos de vencimiento`),
      h('ul', { class: 'lista-aviso' }, g.map((x) => h('li', null, x.titulo))), g[0].detalle));
}

export function medidor(m) {
  const uso = Math.min(m.uso, 1);
  const barra = h('i');
  barra.style.width = `${Math.round(uso * 100)}%`;
  return h('div', { class: `med ${m.nivel}` },
    h('div', { class: 'fila' }, h('span', null, m.texto), h('span', { class: 'mut' }, `${m.id.endsWith('personal') ? `${m.valor} de ${m.limite} personas` : `${soles(m.valor)} de ${soles(m.limite)}`} (${Math.round(m.uso * 100)}%)`)),
    h('div', { class: 'barra', role: 'progressbar', 'aria-valuenow': Math.round(m.uso * 100), 'aria-valuemin': 0, 'aria-valuemax': 100 }, barra));
}

export const avisoLegal = () => h('div', { class: 'aviso-legal ind' },
  icono('alert-triangle'), ' Herramienta de orientación referencial. No reemplaza a un contador colegiado ni constituye asesoría tributaria. Verifica siempre en SUNAT.');

// ---- Marca y tema -------------------------------------------------------------------------
const SVG_NS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs, ...hijos) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
  hijos.forEach((x) => el.append(x));
  return el;
}
// Marca (las dos L) como SVG en línea: hereda el color del texto, así sirve en modo claro y oscuro.
export function logoMarca() {
  return svg('svg', { viewBox: '0 0 124 148', 'aria-hidden': 'true', focusable: 'false', fill: 'currentColor' },
    svg('path', { d: 'M6 0H38V112H118Q124 112 124 118V142Q124 148 118 148H6Q0 148 0 142V6Q0 0 6 0Z' }),
    svg('path', { d: 'M42 0H48V98H116V90H124V104H42Z' }));
}
export function marcaLedger(conTexto = true) {
  return h('a', { class: 'marca', href: '#/panel', 'aria-label': 'Ledger, ir al panel' }, logoMarca(), conTexto ? h('span', { class: 'texto' }, 'ledger') : null);
}
export function marcaGrande() {
  return h('div', { class: 'marca-grande' }, logoMarca(), h('span', null, 'ledger'));
}
export function temaActual() { return document.documentElement.dataset.tema === 'oscuro' ? 'oscuro' : 'claro'; }
export function aplicarTema(t, guardar = true) {
  document.documentElement.dataset.tema = t;
  if (guardar) { try { localStorage.setItem('ledger:tema', t); } catch { /* sin almacenamiento */ } }
}
export function botonTema() {
  const pintar = () => {
    const osc = temaActual() === 'oscuro';
    b.replaceChildren(osc
      ? svg('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'aria-hidden': 'true' },
        svg('circle', { cx: 12, cy: 12, r: 4 }), svg('path', { d: 'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4' }))
      : svg('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
        svg('path', { d: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z' })));
    b.setAttribute('aria-label', osc ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
    b.title = osc ? 'Modo claro' : 'Modo oscuro';
  };
  const b = h('button', { type: 'button', class: 'fab-tema', onclick: () => { aplicarTema(temaActual() === 'oscuro' ? 'claro' : 'oscuro'); pintar(); } });
  pintar();
  return b;
}

/** Aviso de que la app descargable todavía no existe. */
export function appEnDesarrollo() {
  if (document.getElementById('dlg-app')) return;
  const cerrar = () => { dlg.close(); dlg.remove(); };
  const dlg = h('dialog', { id: 'dlg-app', class: 'dialogo', 'aria-labelledby': 'dlg-app-t' },
    h('div', { class: 'dialogo-ic' }, icono('smartphone')),
    h('h2', { id: 'dlg-app-t' }, 'App en desarrollo'),
    h('p', { class: 'mut' }, 'Estamos trabajando en la aplicación para celular. Aún no está disponible para descargar. Mientras tanto puedes usar Ledger completo desde este navegador, también en tu teléfono.'),
    h('div', { class: 'acciones' }, h('button', { type: 'button', onclick: cerrar }, 'Entendido')));
  dlg.addEventListener('cancel', () => dlg.remove());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) cerrar(); });
  document.body.append(dlg); dlg.showModal();
}

/** Avisos del administrador. Cada usuario puede ocultar uno (se recuerda en este navegador). */
export function bannerAnuncios(lista) {
  let ocultos = [];
  try { ocultos = JSON.parse(localStorage.getItem('ledger:anuncios_ocultos')) || []; } catch { /* sin almacenamiento */ }
  const visibles = (lista || []).filter((a) => !ocultos.includes(a.id));
  if (!visibles.length) return null;
  return h('div', { class: 'anuncios', role: 'region', 'aria-label': 'Avisos de Ledger' }, visibles.map((a) => {
    const caja = h('div', { class: `alerta anuncio ${a.nivel === 'importante' ? 'critico' : a.nivel === 'aviso' ? 'aviso' : ''}` },
      h('b', null, a.titulo), h('span', null, a.mensaje),
      h('button', { type: 'button', class: 'anuncio-x', 'aria-label': 'Ocultar aviso', title: 'Ocultar aviso', onclick: () => {
        try { localStorage.setItem('ledger:anuncios_ocultos', JSON.stringify([...ocultos, a.id].slice(-50))); } catch { /* sin almacenamiento */ }
        caja.remove();
      } }, '×'));
    return caja;
  }));
}

/** ¿La web corre dentro de la app de Android? (la app añade «LedgerAndroid» al agente de usuario). */
export const enAppAndroid = () => /LedgerAndroid\//.test(navigator.userAgent);

/** Ventana de descarga del APK. Si el sitio aún no lo incluye, avisa que está en desarrollo. */
export async function descargarApp() {
  let info = null;
  try { const r = await fetch('descargas/version.json', { cache: 'no-cache' }); if (r.ok) info = await r.json(); } catch { /* sin conexión */ }
  if (!info) return appEnDesarrollo();
  if (document.getElementById('dlg-app')) return;
  const cerrar = () => { dlg.close(); dlg.remove(); };
  const mb = (info.bytes / 1048576).toFixed(1);
  const dlg = h('dialog', { id: 'dlg-app', class: 'dialogo', 'aria-labelledby': 'dlg-app-t' },
    h('div', { class: 'dialogo-ic' }, icono('smartphone')),
    h('h2', { id: 'dlg-app-t' }, 'Ledger para Android'),
    h('p', { class: 'mut' }, `Versión ${info.version} · ${mb} MB · Android ${info.android_minimo >= 29 ? '10' : info.android_minimo} o superior.`),
    h('p', { class: 'mut peq' }, 'Al abrir el archivo, Android te pedirá permitir la instalación desde este navegador. Es normal: la app no se distribuye por Play Store.'),
    h('details', { class: 'huella' }, h('summary', null, 'Verificar la descarga (SHA-256)'), h('code', null, info.sha256)),
    h('div', { class: 'acciones' }, h('a', { class: 'btn', href: 'descargas/ledger.apk', download: 'ledger.apk', onclick: () => setTimeout(cerrar, 400) }, icono('download'), 'Descargar APK'),
      h('button', { type: 'button', class: 'sec', onclick: cerrar }, 'Cerrar')));
  dlg.addEventListener('cancel', () => dlg.remove());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) cerrar(); });
  document.body.append(dlg); dlg.showModal();
}
