// Ledgi, la mascota de Ledger: cabeza blanca de gatito con delineado azul y ojos negros que siguen al cursor (o al dedo).
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}, ...hijos) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  for (const x of hijos) if (x) e.append(x);
  return e;
};
const CUERPO = 'M14 60C13 38 21 19 33 14C42 11 48 23 60 23C72 23 78 11 87 14C99 19 107 38 106 60C105 80 88 92 60 92C32 92 15 80 14 60Z';
const MAX = 5; // desplazamiento máximo de los ojos (unidades del dibujo)
let escuchando = false;
let pendiente = null;

/** Crea una mascota. `tam` es el ancho en px; con `titulo` queda descrita para lectores de pantalla. */
export function crearMascota({ tam = 110, titulo = null } = {}) {
  const ojo = (cx) => s('g', { class: 'm-mira', 'data-cx': cx, transform: 'translate(0 0)' },
    s('g', { class: 'm-parpadeo' }, s('ellipse', { cx, cy: 58, rx: 6.2, ry: 8.6, class: 'm-ojo' }), s('circle', { cx: cx - 1.8, cy: 54.5, r: 1.9, class: 'm-brillo' })));
  const svg = s('svg', { viewBox: '0 0 120 104', width: tam, height: Math.round(tam * 104 / 120), class: 'mascota', role: titulo ? 'img' : 'presentation', 'aria-hidden': titulo ? null : 'true', focusable: 'false' },
    s('ellipse', { cx: 60, cy: 98, rx: 30, ry: 3.4, class: 'm-sombra' }),
    s('path', { d: CUERPO, class: 'm-cuerpo' }),
    s('path', { d: 'M24 38C26 28 30 22 34 20', class: 'm-reflejo', fill: 'none' }),
    ojo(44), ojo(76));
  if (titulo) svg.append(Object.assign(s('title'), { textContent: titulo }));
  activarOjos();
  return svg;
}

/** Hace que todos los ojos de las mascotas de la página sigan al puntero. Se instala una sola vez. */
export function activarOjos() {
  if (escuchando) return;
  escuchando = true;
  const mover = (x, y) => {
    pendiente = null;
    for (const m of document.querySelectorAll('svg.mascota')) {
      const r = m.getBoundingClientRect();
      if (!r.width) continue;
      const dx = x - (r.left + r.width / 2); const dy = y - (r.top + r.height * 0.55);
      const d = Math.hypot(dx, dy) || 1;
      const f = Math.min(1, d / 160) * MAX; // lejos mira de frente al cursor; cerca se mueve menos
      const tx = (dx / d) * f; const ty = (dy / d) * f * 0.8;
      m.querySelectorAll('.m-mira').forEach((g) => g.setAttribute('transform', `translate(${tx.toFixed(2)} ${ty.toFixed(2)})`));
    }
  };
  const alMover = (e) => { if (pendiente) cancelAnimationFrame(pendiente); pendiente = requestAnimationFrame(() => mover(e.clientX, e.clientY)); };
  window.addEventListener('pointermove', alMover, { passive: true });
  window.addEventListener('pointerdown', alMover, { passive: true });
}
