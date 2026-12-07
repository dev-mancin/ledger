// Vidrio líquido con refracción real: un filtro SVG desplaza el fondo en los bordes de cada superficie (con un leve
// desfase por canal de color, como una lente) y luego se desenfoca. Solo Chromium (Chrome, Edge, WebView de Android)
// admite filtros SVG dentro de backdrop-filter; en otros navegadores la web conserva el desenfoque normal.
(function () {
  if (!/Chrome\//.test(navigator.userAgent)) return;
  var NS = 'http://www.w3.org/2000/svg';
  // Mapa de desplazamiento: gris medio = sin desplazar; hacia los bordes empuja en X (rojo) y en Y (azul).
  var mapa = '<svg xmlns="' + NS + '" viewBox="0 0 200 200" preserveAspectRatio="none"><defs>'
    + '<linearGradient id="r" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#f00"/></linearGradient>'
    + '<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#00f"/></linearGradient>'
    + '<filter id="d" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter></defs>'
    + '<rect width="200" height="200" fill="#000"/><rect width="200" height="200" fill="url(#r)"/>'
    + '<rect width="200" height="200" fill="url(#b)" style="mix-blend-mode:difference"/>'
    + '<rect x="22" y="22" width="156" height="156" rx="34" fill="#808080" filter="url(#d)"/></svg>';
  function el(n, a, hijos) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); (hijos || []).forEach(function (h) { e.appendChild(h); }); return e; }
  function canal(id, escala, matriz, res) {
    return [
      el('feDisplacementMap', { 'in': 'SourceGraphic', in2: 'map', result: 'd' + id, scale: escala, xChannelSelector: 'R', yChannelSelector: 'B' }),
      el('feColorMatrix', { 'in': 'd' + id, type: 'matrix', values: matriz, result: res })
    ];
  }
  function montar() {
    if (document.getElementById('lg-refraccion')) return;
    var img = el('feImage', { x: '0', y: '0', width: '100%', height: '100%', preserveAspectRatio: 'none', result: 'map' });
    img.setAttributeNS('http://www.w3.org/1999/xlink', 'href', 'data:image/svg+xml,' + encodeURIComponent(mapa));
    img.setAttribute('href', 'data:image/svg+xml,' + encodeURIComponent(mapa));
    var hijos = [img].concat(
      canal('r', -30, '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0', 'red'),
      canal('g', -36, '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0', 'green'),
      canal('b', -42, '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0', 'blue'),
      [el('feBlend', { 'in': 'red', in2: 'green', mode: 'screen', result: 'rg' }), el('feBlend', { 'in': 'rg', in2: 'blue', mode: 'screen', result: 'out' }), el('feGaussianBlur', { 'in': 'out', stdDeviation: '2' })]
    );
    var filtro = el('filter', { id: 'lg-refraccion', 'color-interpolation-filters': 'sRGB', x: '0%', y: '0%', width: '100%', height: '100%' }, hijos);
    var svg = el('svg', { 'aria-hidden': 'true', width: '0', height: '0', focusable: 'false' }, [el('defs', {}, [filtro])]);
    svg.style.position = 'absolute';
    document.body.appendChild(svg);
    document.documentElement.classList.add('lg-refraccion');
  }
  if (document.body) montar(); else document.addEventListener('DOMContentLoaded', montar);
})();
