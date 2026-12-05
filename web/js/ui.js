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

export function campo(etiqueta, input, ayuda) {
  return h('div', null, h('label', null, etiqueta, ayuda ? h('span', { class: 'ayuda' }, ayuda) : null), input);
}

export function alerta(a) {
  return h('div', { class: `alerta ${a.nivel}`, role: a.nivel === 'critico' ? 'alert' : null }, h('b', null, a.titulo), a.detalle);
}

export function medidor(m) {
  const uso = Math.min(m.uso, 1);
  const barra = h('i');
  barra.style.width = `${Math.round(uso * 100)}%`;
  return h('div', { class: `med ${m.nivel}` },
    h('div', { class: 'fila' }, h('span', null, m.texto), h('span', { class: 'mut' }, `${m.id.endsWith('personal') ? `${m.valor} de ${m.limite} personas` : `${soles(m.valor)} de ${soles(m.limite)}`} (${Math.round(m.uso * 100)}%)`)),
    h('div', { class: 'barra', role: 'progressbar', 'aria-valuenow': Math.round(m.uso * 100), 'aria-valuemin': 0, 'aria-valuemax': 100 }, barra));
}

export const avisoLegal = () => h('div', { class: 'aviso-legal' },
  '⚠ Herramienta de orientación referencial. No reemplaza a un contador colegiado ni constituye asesoría tributaria. ',
  'Las reglas están en estado BORRADOR hasta su validación profesional. Verifica siempre en SUNAT.');
