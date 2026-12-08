// Demo guiada: recorre la web con datos de ejemplo y termina llevando al usuario a usar sus propios datos.
import { h } from '../ui.js';
import { icono } from '../icons.js';
import { crearMascota } from '../mascota.js';

const CLAVE = 'ledger:tutorial';
const porTexto = (sel, txt) => [...document.querySelectorAll(sel)].find((e) => e.textContent.includes(txt));

export const PASOS = [
  { ruta: 'panel', titulo: 'Hola, soy Ledgi', texto: 'Soy Ledgi y te acompaño en este recorrido por Ledger con «Bodega Ejemplo», un negocio ficticio. Puedes tocar todo sin miedo: nada de esto es tuyo ni se envía a un servidor. Al final empiezas con tus propios datos.' },
  { ruta: 'panel', titulo: 'Tu panel', texto: 'Aquí ves lo esencial: impuesto del mes, ingresos, caja disponible y el próximo vencimiento. Con «Editar panel» mueves, agrandas o quitas bloques.', foco: () => porTexto('button', 'Editar panel') },
  { ruta: 'panel', titulo: 'Menú lateral', texto: 'Pasa el mouse por la barra de la izquierda para abrirla. Con el pin la dejas fija. En el celular se abre con el botón de arriba.', foco: () => document.querySelector('.sidebar') },
  { ruta: 'perfil', titulo: 'Tu perfil tributario', texto: 'Tu RUC, tipo de contribuyente, régimen y rentas definen tus vencimientos y límites. Al terminar la demo crearás el tuyo aquí.', foco: () => document.querySelector('main form.card') },
  { ruta: 'registros', titulo: 'Registros mensuales', texto: 'Anota las ventas, compras y gastos de cada mes, o importa un archivo CSV. Con eso Ledger calcula tu impuesto estimado.', foco: () => document.querySelector('main form.card') },
  { ruta: 'compras', titulo: 'Validador de compras', texto: 'Registra cada comprobante: Ledger te avisa si da derecho a crédito fiscal, si el RUC es válido o si falta la bancarización.', foco: () => document.querySelector('main form.card') },
  { ruta: 'calendario', titulo: 'Obligaciones', texto: 'Marca cada mes como presentado y pagado. Los atrasos se avisan en el panel y puedes llevar los vencimientos a tu calendario (.ics).', foco: () => document.querySelector('main table') },
  { ruta: 'caja', titulo: 'Caja real e impuestos', texto: 'No todo lo que hay en caja es tuyo: Ledger separa el dinero reservado para SUNAT y te dice cuánto te falta o te sobra.', foco: () => document.querySelector('main .card') },
  { ruta: 'simulador', titulo: 'Comparar regímenes', texto: 'Compara NRUS, RER, RMT y RG con tus cifras para ver cuál te conviene. Es una orientación; tu contador decide.', foco: () => document.querySelector('main table') },
  { ruta: 'informe', titulo: 'Informe mensual', texto: 'Descarga un resumen del mes en PDF o CSV para compartirlo con tu contador.', foco: () => document.querySelector('main .card') },
  { ruta: 'panel', titulo: 'Listo para usar tus datos', texto: 'Terminó la demo. Cerraremos los datos de ejemplo y te llevaremos a crear tu perfil. Si prefieres, sigue explorando un rato más.', final: true },
];

export const tutorialActivo = () => sessionStorage.getItem(CLAVE) !== null;
export const pasoTutorial = () => Math.min(Math.max(Number(sessionStorage.getItem(CLAVE)) || 0, 0), PASOS.length - 1);
export const iniciarTutorial = (n = 0) => sessionStorage.setItem(CLAVE, String(n));
export const cerrarTutorial = () => sessionStorage.removeItem(CLAVE);

function irAPaso(n) {
  iniciarTutorial(n);
  const destino = `#/${PASOS[n].ruta}`;
  if (location.hash === destino) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = destino;
}

/** Tarjeta flotante con el paso actual. `terminar` cierra la demo y deja al usuario empezar con sus datos. */
export function montarTutorial({ terminar }) {
  if (!tutorialActivo()) return null;
  const n = pasoTutorial(); const p = PASOS[n];
  const cerrar = () => { cerrarTutorial(); window.dispatchEvent(new HashChangeEvent('hashchange')); };
  const puntos = h('div', { class: 'tuto-puntos', 'aria-hidden': 'true' }, PASOS.map((_, i) => h('i', { class: i === n ? 'on' : i < n ? 'hecho' : '' })));
  const vineta = h('div', { class: 'vineta' },
    h('div', { class: 'tuto-top' }, h('span', { class: 'tuto-paso' }, `Ledgi · paso ${n + 1} de ${PASOS.length}`),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Cerrar la guía', title: 'Cerrar la guía (la demo sigue)', onclick: cerrar }, icono('x'))),
    h('h3', null, p.titulo), h('p', null, p.texto), puntos,
    h('div', { class: 'tuto-pie' },
      n > 0 ? h('button', { type: 'button', class: 'sec', onclick: () => irAPaso(n - 1) }, 'Anterior') : h('span'),
      p.final ? h('div', { class: 'fila' }, h('button', { type: 'button', class: 'sec', onclick: cerrar }, 'Seguir explorando'), h('button', { type: 'button', onclick: terminar }, 'Usar mis datos'))
        : h('button', { type: 'button', onclick: () => irAPaso(n + 1) }, 'Siguiente')));
  // Ledgi «habla»: cada paso nuevo la hace saltar un poco y la viñeta sale de ella.
  return h('aside', { class: 'tuto', role: 'dialog', 'aria-label': 'Demo guiada con Ledgi, la mascota de Ledger', 'aria-live': 'polite' }, vineta, crearMascota({ tam: 112, titulo: 'Ledgi' }));
}

/** Resalta el elemento del paso actual (si lo hay). Se llama después de pintar la pantalla. */
export function aplicarFocoTutorial() {
  if (!tutorialActivo()) return;
  const p = PASOS[pasoTutorial()]; const el = p.foco && p.foco();
  if (!el) return;
  el.classList.add('tuto-foco');
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
