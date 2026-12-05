// Gráficos SVG sin librerías. Sin estilos en línea (CSP): los colores salen de clases CSS.
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, texto) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (texto != null) e.textContent = texto;
  return e;
};
const abrev = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} M` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)} mil` : String(Math.round(n)));

/** Barras agrupadas. categorias: ['Ene',...]; series: [{nombre, clase, valores:[..]}]. */
export function graficoBarras(categorias, series, { titulo = '', alto = 220 } = {}) {
  const W = 640; const m = { t: 24, r: 8, b: 28, l: 52 };
  const max = Math.max(1, ...series.flatMap((s) => s.valores));
  const svg = el('svg', { viewBox: `0 0 ${W} ${alto}`, role: 'img', 'aria-label': titulo || 'Gráfico de barras', class: 'grafico' });
  svg.append(el('title', {}, titulo));
  const ph = alto - m.t - m.b; const pw = W - m.l - m.r;
  for (let i = 0; i <= 4; i++) {
    const y = m.t + ph - (ph * i) / 4;
    svg.append(el('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, class: 'g-eje' }), el('text', { x: m.l - 6, y: y + 4, class: 'g-txt', 'text-anchor': 'end' }, abrev((max * i) / 4)));
  }
  const gw = pw / categorias.length; const bw = Math.max(3, (gw * 0.7) / series.length);
  categorias.forEach((c, i) => {
    series.forEach((s, j) => {
      const v = s.valores[i] || 0; const hgt = (v / max) * ph;
      const r = el('rect', { x: m.l + i * gw + gw * 0.15 + j * bw, y: m.t + ph - hgt, width: bw - 1, height: Math.max(0, hgt), class: s.clase });
      r.append(el('title', {}, `${s.nombre} ${c}: S/ ${v.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`));
      svg.append(r);
    });
    svg.append(el('text', { x: m.l + i * gw + gw / 2, y: alto - 10, class: 'g-txt', 'text-anchor': 'middle' }, c));
  });
  series.forEach((s, j) => { // leyenda
    svg.append(el('rect', { x: m.l + j * 130, y: 4, width: 10, height: 10, class: s.clase }), el('text', { x: m.l + j * 130 + 14, y: 13, class: 'g-txt' }, s.nombre));
  });
  return svg;
}

/** Barra horizontal de composición (partes que suman un total). partes: [{nombre, valor, clase}]. */
export function graficoComposicion(partes, { titulo = '' } = {}) {
  const total = partes.reduce((t, p) => t + Math.max(0, p.valor), 0);
  const svg = el('svg', { viewBox: '0 0 640 70', role: 'img', 'aria-label': titulo || 'Composición', class: 'grafico' });
  let x = 0;
  partes.forEach((p, i) => {
    const w = total > 0 ? (Math.max(0, p.valor) / total) * 640 : 0;
    if (w > 0) { const r = el('rect', { x, y: 4, width: w, height: 24, class: p.clase }); r.append(el('title', {}, `${p.nombre}: S/ ${p.valor.toLocaleString('es-PE')}`)); svg.append(r); }
    x += w;
    svg.append(el('rect', { x: i * 210, y: 44, width: 10, height: 10, class: p.clase }), el('text', { x: i * 210 + 14, y: 53, class: 'g-txt' }, `${p.nombre}: S/ ${Math.round(p.valor).toLocaleString('es-PE')}`));
  });
  return svg;
}

/* ------------------------------------------------------------------ Gráficos configurables del panel */
const PAL = ['g-a', 'g-b', 'g-c', 'g-d', 'g-e', 'g-f', 'g-g', 'g-h'];
const fmt = (v, formato) => (formato === 'money' ? `S/ ${v.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : v.toLocaleString('es-PE'));

function lineas(m, { alto = 240 } = {}) {
  const W = 640; const mg = { t: 24, r: 12, b: 28, l: 52 };
  const max = Math.max(1, ...m.series.flatMap((s) => s.datos));
  const svg = el('svg', { viewBox: `0 0 ${W} ${alto}`, role: 'img', 'aria-label': m.titulo, class: 'grafico' });
  const ph = alto - mg.t - mg.b; const pw = W - mg.l - mg.r;
  for (let i = 0; i <= 4; i++) {
    const y = mg.t + ph - (ph * i) / 4;
    svg.append(el('line', { x1: mg.l, x2: W - mg.r, y1: y, y2: y, class: 'g-eje' }), el('text', { x: mg.l - 6, y: y + 4, class: 'g-txt', 'text-anchor': 'end' }, abrev((max * i) / 4)));
  }
  const paso = m.labels.length > 1 ? pw / (m.labels.length - 1) : 0;
  m.labels.forEach((c, i) => svg.append(el('text', { x: mg.l + i * paso, y: alto - 10, class: 'g-txt', 'text-anchor': 'middle' }, c)));
  m.series.forEach((s, j) => {
    const pts = s.datos.map((v, i) => [mg.l + i * paso, mg.t + ph - (v / max) * ph]);
    svg.append(el('polyline', { points: pts.map((p) => p.join(',')).join(' '), class: `gl gl-${PAL[j]}`, fill: 'none' }));
    pts.forEach(([x, y], i) => { const c = el('circle', { cx: x, cy: y, r: 3.5, class: PAL[j] }); c.append(el('title', {}, `${s.nombre} ${m.labels[i]}: ${fmt(s.datos[i], m.formato)}`)); svg.append(c); });
    svg.append(el('rect', { x: mg.l + j * 130, y: 4, width: 10, height: 10, class: PAL[j] }), el('text', { x: mg.l + j * 130 + 14, y: 13, class: 'g-txt' }, s.nombre));
  });
  return svg;
}

function horizontales(m) {
  const s = m.series[0]; const filas = m.labels.length;
  const alto = Math.max(120, filas * 26 + 12); const lw = 92; const W = 640;
  const max = Math.max(1, ...s.datos);
  const svg = el('svg', { viewBox: `0 0 ${W} ${alto}`, role: 'img', 'aria-label': m.titulo, class: 'grafico' });
  m.labels.forEach((c, i) => {
    const y = 6 + i * 26; const w = ((W - lw - 90) * s.datos[i]) / max;
    svg.append(el('text', { x: lw - 8, y: y + 14, class: 'g-txt', 'text-anchor': 'end' }, c));
    const r = el('rect', { x: lw, y, width: Math.max(0, w), height: 18, rx: 4, class: 'g-a' }); r.append(el('title', {}, `${c}: ${fmt(s.datos[i], m.formato)}`));
    svg.append(r, el('text', { x: lw + w + 6, y: y + 14, class: 'g-txt' }, abrev(s.datos[i])));
  });
  return svg;
}

function circular(m) {
  const s = m.series[0]; const total = s.datos.reduce((t, v) => t + Math.max(0, v), 0);
  const svg = el('svg', { viewBox: '0 0 420 240', role: 'img', 'aria-label': m.titulo, class: 'grafico' });
  const r = 68; const C = 2 * Math.PI * r; let acum = 0;
  m.labels.forEach((c, i) => {
    const v = Math.max(0, s.datos[i]); const largo = total ? (v / total) * C : 0;
    if (largo > 0) {
      const a = el('circle', { cx: 0, cy: 0, r, fill: 'none', 'stroke-width': 30, 'stroke-dasharray': `${largo} ${C - largo}`, 'stroke-dashoffset': -acum, transform: 'translate(105 120) rotate(-90)', class: `gs gs-${PAL[i % 8]}` });
      a.append(el('title', {}, `${c}: ${fmt(v, m.formato)} (${Math.round((v / total) * 100)}%)`)); svg.append(a);
    }
    acum += largo;
    svg.append(el('rect', { x: 205, y: 24 + i * 22, width: 10, height: 10, class: PAL[i % 8] }), el('text', { x: 221, y: 33 + i * 22, class: 'g-txt' }, `${c.length > 22 ? `${c.slice(0, 21)}…` : c}: ${abrev(v)}`));
  });
  svg.append(el('text', { x: 105, y: 125, class: 'g-total', 'text-anchor': 'middle' }, abrev(total)));
  return svg;
}

/** Dibuja una métrica con el tipo elegido: 'bar' | 'barh' | 'line' | 'doughnut'. m: {titulo, formato, labels, series:[{nombre,datos}]}. */
export function dibujarMetrica(tipo, m) {
  if (tipo === 'doughnut') return circular(m);
  if (tipo === 'line') return lineas(m);
  if (tipo === 'barh') return horizontales(m);
  return graficoBarras(m.labels, m.series.map((s, i) => ({ nombre: s.nombre, clase: PAL[i], valores: s.datos })), { titulo: m.titulo });
}
