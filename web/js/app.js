import { fotoValida } from './foto.js';
import { h, toast, avisoLegal, logoMarca, botonTema, bannerAnuncios } from './ui.js';
import { icono } from './icons.js';
import { montarTutorial, aplicarFocoTutorial, iniciarTutorial, cerrarTutorial } from './views/tutorial.js';
import { repoLocal } from './data/repo-local.js';
import { crearRepoSupabase, disponible } from './data/repo-supabase.js';
import { crearCargador, aniosSelector, MENSAJE_PROVISIONAL } from './data/ejercicios.js';
import { VERSION_LEGAL } from './data/legal.js';
import { vistaAcceso, vistaMfa, vistaNuevaClave, vistaConsentimiento } from './views/acceso.js';
import { vistaCuenta } from './views/cuenta.js';
import { vistaInicio } from './views/inicio.js';
import { vistaPanel } from './views/panel.js';
import { vistaPerfil } from './views/perfil.js';
import { vistaRegistros } from './views/registros.js';
import { vistaFuentes } from './views/fuentes.js';
import { vistaCapital } from './views/capital.js';
import { vistaResumen } from './views/resumen.js';
import { vistaSimulador } from './views/simulador.js';
import { vistaTrabajo } from './views/trabajo.js';
import { vistaCalendario } from './views/calendario.js';
import { vistaAdmin, PESTANAS, pestanaDeRuta } from './views/admin.js';
import { cargarEjemplo } from './data/ejemplo.js';
import { elegirRemotos } from './data/validacion.js';
import { vistaCaja } from './views/caja.js';
import { vistaCompras } from './views/compras.js';
import { vistaInforme } from './views/informe.js';
import { vistaCompartir } from './views/compartir.js';
import { vistaLegal } from './views/info.js';

const raiz = document.getElementById('raiz');
const ctx = { repo: null, reglas: null, cronograma: null, cargador: null, anios: [], ejercicio: new Date().getFullYear(), consentido: false, contribuyentes: [], actual: null, sesion: null, ir, refrescar };

const RUTAS = {
  panel: { t: 'Panel', v: vistaPanel },
  inicio: { t: 'Inicio · 3ª', v: vistaInicio }, resumen: { t: 'Resumen', v: vistaResumen }, fuentes: { t: 'Ingresos', v: vistaFuentes }, registros: { t: 'Registros', v: vistaRegistros },
  simulador: { t: 'Régimen 3ª', v: vistaSimulador }, trabajo: { t: '1ª · 4ª · 5ª', v: vistaTrabajo }, capital: { t: '2ª Capital', v: vistaCapital },
  calendario: { t: 'Obligaciones', v: vistaCalendario }, caja: { t: 'Caja e IGV', v: vistaCaja }, compras: { t: 'Compras', v: vistaCompras }, informe: { t: 'Informe', v: vistaInforme }, perfil: { t: 'Perfil', v: vistaPerfil },
  admin: { t: 'Admin', v: vistaAdmin }, compartir: { t: 'Contador', v: vistaCompartir }, cuenta: { t: 'Cuenta', v: vistaCuenta }, legal: { t: 'Legal', v: vistaLegal },
};

function ir(ruta) { location.hash = `#/${ruta}`; }

async function cargarDatosBase() {
  const leerJson = async (u) => { const r = await fetch(u, { cache: 'no-cache' }); return r.ok ? r.json() : null; };
  const indice = await leerJson('js/data/ejercicios.json');
  if (!indice || !indice.anios || !indice.anios.length) throw new Error('No se pudo cargar js/data/ejercicios.json');
  ctx.leerJson = leerJson;
  ctx.aniosBase = indice.anios;
  ctx.cargador = crearCargador(leerJson, indice.anios);
  ctx.anios = aniosSelector(indice.anios);
  const guardado = Number(sessionStorage.getItem('ledger_ejercicio'));
  ctx.ejercicio = ctx.anios.includes(guardado) ? guardado : Math.min(Math.max(new Date().getFullYear(), ctx.anios[0]), ctx.anios[ctx.anios.length - 1]);
}

/** En modo nube, las reglas y cronogramas publicados en la base (ya validados) reemplazan a los archivos del sitio del mismo año. */
async function cargarRemotas() {
  if (ctx.repo.modo !== 'nube' || !ctx.sesion || ctx.sesion.aal !== 'aal2') return;
  // Se vuelve a consultar cada minuto: si el administrador cambia una regla, los demás la reciben sin reiniciar sesión.
  if (ctx.remotasCargadas && Date.now() - ctx.remotasEn < 60000) return;
  ctx.remotasCargadas = true; ctx.remotasEn = Date.now();
  try {
    ctx.esAdmin = await ctx.repo.soyAdmin();
    const r = elegirRemotos(await ctx.repo.reglasPublicadas(), await ctx.repo.cronogramasPublicados());
    if (r.descartados.length) console.warn('Reglas remotas descartadas:', r.descartados);
    const leer = async (u) => {
      const m = /js\/data\/(reglas|cronograma)-(\d{4})\.json$/.exec(u);
      if (m) { const x = (m[1] === 'reglas' ? r.reglas : r.cronogramas).get(Number(m[2])); if (x) return x; }
      return ctx.leerJson(u);
    };
    const anios = [...new Set([...ctx.aniosBase, ...r.reglas.keys()])].sort((x, y) => x - y);
    ctx.cargador = crearCargador(leer, anios);
    ctx.anios = aniosSelector(anios);
    if (!ctx.anios.includes(ctx.ejercicio)) ctx.ejercicio = ctx.anios[ctx.anios.length - 1];
  } catch (e) { console.warn('No se pudieron leer reglas remotas; se usan las del sitio.', e); }
}

/** Avisos publicados por el administrador (se refrescan cada 2 minutos). */
async function cargarAnuncios() {
  if (ctx.repo.modo !== 'nube') { ctx.anuncios = []; return; }
  if (ctx.anunciosEn && Date.now() - ctx.anunciosEn < 120000) return;
  ctx.anunciosEn = Date.now();
  try { ctx.anuncios = await ctx.repo.anunciosVigentes(); } catch { ctx.anuncios = ctx.anuncios || []; }
}

async function cargarReglasDelEjercicio() {
  await cargarRemotas();
  ctx.reglas = await ctx.cargador.reglas(ctx.ejercicio);
  ctx.cronograma = await ctx.cargador.cronograma(ctx.ejercicio);
  ctx.cronogramaRegistros = await ctx.cargador.cronogramaRegistros(ctx.ejercicio);
}

async function refrescar() {
  ctx.contribuyentes = await ctx.repo.listarContribuyentes();
  const guardado = sessionStorage.getItem('ledger_actual');
  ctx.actual = ctx.contribuyentes.find((c) => c.id === guardado) || ctx.contribuyentes[0] || null;
  if (ctx.actual) sessionStorage.setItem('ledger_actual', ctx.actual.id);
}

const ICONO_RUTA = { panel: 'layout', inicio: 'home', resumen: 'file-text', fuentes: 'layers', registros: 'table', simulador: 'scale', trabajo: 'briefcase', capital: 'landmark', calendario: 'calendar', caja: 'wallet', compras: 'cart', informe: 'bar-chart', perfil: 'user', compartir: 'users', cuenta: 'lock', admin: 'shield' };
const GRUPOS_MENU = [['panel', 'inicio', 'resumen'], ['fuentes', 'registros', 'caja', 'compras', 'calendario', 'informe'], ['simulador', 'trabajo', 'capital'], ['perfil', 'compartir', 'cuenta', 'admin']];
const raizHtml = document.documentElement;
const enDemo = () => ctx.repo && ctx.repo.modo === 'local' && Boolean(localStorage.getItem('ledger:demo'));
/** Cierra la demo: borra solo el contribuyente de ejemplo y lleva a crear el perfil propio. */
async function terminarDemo() {
  const id = localStorage.getItem('ledger:demo');
  try { if (id) await ctx.repo.borrarContribuyente(id); } catch (e) { toast(e.message, true); return; }
  localStorage.removeItem('ledger:demo'); cerrarTutorial(); sessionStorage.removeItem('ledger_actual'); ctx.actual = null;
  toast('Demo cerrada. Crea tu perfil para empezar con tus datos.');
  ir('perfil'); window.dispatchEvent(new HashChangeEvent('hashchange'));
}
let menuListo = false;

function cascaron(titulo, contenido, ruta) {
  raizHtml.classList.remove('nav-open');
  if (!menuListo) { menuListo = true; document.addEventListener('keydown', (e) => { if (e.key === 'Escape') raizHtml.classList.remove('nav-open'); }); }
  const habilitada = (k) => ctx.actual || ctx.esAdmin || k === 'perfil' || k === 'cuenta';
  const grupos = (ctx.esAdmin ? [['admin']] : GRUPOS_MENU.map((g) => g.filter((k) => RUTAS[k] && k !== 'admin'))).filter((g) => g.length);
  const itemsAdmin = [['panel', 'Panel', 'layout'], ...PESTANAS];
  const enlaces = ctx.esAdmin
    ? [h('ul', { class: 'nav-list' }, itemsAdmin.map(([id, texto, ic]) => h('li', null, h('a', { href: id === 'panel' ? '#/admin' : `#/admin?t=${id}`, class: `nav-item-link${id === pestanaDeRuta() ? ' act' : ''}`, 'aria-current': id === pestanaDeRuta() ? 'page' : null },
      h('span', { class: 'nav-icon' }, icono(ic)), h('span', { class: 'nav-label' }, texto)))))] : null;
  const menu = h('nav', { class: 'sidebar-nav', id: 'menu-principal', 'aria-label': 'Principal' },
    enlaces || grupos.map((g, i) => [i > 0 ? h('div', { class: 'nav-divider', role: 'presentation' }) : null,
      h('ul', { class: 'nav-list' }, g.map((k) => h('li', null,
        h('a', { href: `#/${k}`, class: `nav-item-link${k === ruta ? ' act' : ''}${habilitada(k) ? '' : ' off'}`, title: habilitada(k) ? RUTAS[k].t : 'Primero crea tu perfil', 'aria-current': k === ruta ? 'page' : null },
          h('span', { class: 'nav-icon' }, icono(ICONO_RUTA[k] || 'info')), h('span', { class: 'nav-label' }, RUTAS[k].t)))))]));
  const selector = ctx.contribuyentes.length > 1 ? h('select', {
    'aria-label': 'Contribuyente', onchange: (e) => { sessionStorage.setItem('ledger_actual', e.target.value); route(); },
  }, ctx.contribuyentes.map((c) => h('option', { value: c.id, selected: ctx.actual && c.id === ctx.actual.id }, c.nombre))) : null;
  const anio = h('select', { 'aria-label': 'Ejercicio (año)', onchange: (e) => { ctx.ejercicio = Number(e.target.value); sessionStorage.setItem('ledger_ejercicio', String(ctx.ejercicio)); route(); } },
    ctx.anios.map((x) => h('option', { value: x, selected: x === ctx.ejercicio }, `Ejercicio ${x}`)));
  const salir = h('button', { type: 'button', class: 'icon-btn', 'aria-label': ctx.repo.modo === 'local' ? 'Salir del modo local' : 'Cerrar sesión', title: ctx.repo.modo === 'local' ? 'Salir del modo local' : 'Cerrar sesión', onclick: async () => {
    await ctx.repo.cerrarSesion(); ctx.sesion = null;
    if (ctx.repo.modo === 'local') { localStorage.removeItem('ledger_modo'); location.hash = '#/acceso'; location.reload(); } else ir('acceso');
  } }, icono('log-out'));
  const pin = h('button', { type: 'button', class: 'icon-btn nav-pin', 'aria-label': 'Mantener el menú abierto', title: 'Mantener el menú abierto', 'aria-pressed': raizHtml.classList.contains('nav-pinned') ? 'true' : 'false', onclick: (e) => {
    const fijo = raizHtml.classList.toggle('nav-pinned');
    try { localStorage.setItem('ledger:nav', fijo ? 'fijo' : 'auto'); } catch { /* sin almacenamiento */ }
    e.currentTarget.setAttribute('aria-pressed', fijo ? 'true' : 'false'); e.currentTarget.blur();
  } }, icono('pin'));
  const nombre = ctx.esAdmin ? 'Administrador' : ctx.actual ? ctx.actual.nombre : 'Sin perfil';
  const lateral = h('aside', { class: 'sidebar', id: 'sidebar', 'aria-label': 'Menú principal' },
    h('div', { class: 'sidebar-head' }, h('a', { class: 'brand', href: '#/panel', title: 'Ir al panel' }, h('span', { class: 'brand-mark' }, logoMarca()), h('span', { class: 'brand-text' }, 'ledger')), pin),
    menu,
    h('div', { class: 'sidebar-user' }, h('span', { class: 'user-avatar', title: nombre }, fotoValida(ctx.sesion && ctx.sesion.foto) ? h('img', { src: ctx.sesion.foto, alt: '' }) : (nombre.trim().slice(0, 1).toUpperCase() || 'L')),
      h('span', { class: 'user-data' }, h('span', { class: 'user-name' }, nombre), h('span', { class: 'user-role' }, ctx.repo.modo === 'local' ? 'Modo local' : 'Cuenta en la nube')), salir));
  const scrim = h('div', { class: 'nav-scrim', 'aria-hidden': 'true', onclick: () => raizHtml.classList.remove('nav-open') });
  const barra = h('header', { class: 'topbar' },
    h('button', { type: 'button', class: 'icon-btn nav-toggle', 'aria-label': 'Abrir menú', 'aria-controls': 'sidebar', onclick: () => raizHtml.classList.toggle('nav-open') }, icono('menu')),
    h('span', { class: 'topbar-title' }, RUTAS[ruta].t),
    h('div', { class: 'topbar-actions' }, enDemo() ? h('button', { type: 'button', class: 'sec chip-demo', title: 'Estás viendo datos de ejemplo', onclick: () => { iniciarTutorial(0); location.hash = '#/panel'; window.dispatchEvent(new HashChangeEvent('hashchange')); } }, 'Demo · ver guía') : null, selector, ctx.esAdmin ? null : anio, botonTema()));
  const tuto = enDemo() ? montarTutorial({ terminar: terminarDemo }) : null;
  return [lateral, scrim, tuto, h('div', { class: 'app-main' }, barra,
    h('main', { id: 'principal' }, bannerAnuncios(ctx.anuncios), avisoLegal(), ctx.reglas.provisional ? h('div', { class: 'alerta aviso' }, h('b', null, 'Reglas provisionales'), MENSAJE_PROVISIONAL(ctx.reglas)) : null, contenido),
    h('footer', null, `Datos en: ${ctx.repo.modo === 'local' ? 'este navegador (modo local, no se comparte)' : 'la nube con aislamiento por contribuyente'}. `,
      h('a', { href: '#/legal' }, 'Privacidad y términos'), ' · ', h('a', { href: '#/legal' }, 'Licencia AGPL-3.0'), ' · ', h('a', { href: 'https://github.com/dev-mancin/ledger', target: '_blank', rel: 'noopener noreferrer' }, 'Código fuente')))];
}

// Alinea cada encabezado con su columna: números a la derecha, casillas al centro, texto a la izquierda.
function alinearTablas(raizDom) {
  for (const tabla of raizDom.querySelectorAll('table')) {
    const ths = [...tabla.querySelectorAll('thead th')];
    const fila = tabla.querySelector('tbody tr');
    if (!fila || !ths.length) continue;
    const tds = [...fila.children];
    ths.forEach((th, i) => {
      const td = tds[i]; if (!td) return;
      th.classList.remove('n', 'c');
      if (td.classList.contains('n')) th.classList.add('n');
      else if (td.querySelector('input[type=checkbox]') && td.children.length === 1) { th.classList.add('c'); td.classList.add('c'); }
    });
  }
}

async function route() {
  const ruta = (location.hash.replace(/^#\//, '') || 'panel').split('?')[0];
  try {
    if (!ctx.sesion) ctx.sesion = await ctx.repo.sesion();
    if (!ctx.sesion && !['acceso', 'legal'].includes(ruta)) return ir('acceso');
    if (ctx.sesion && ctx.repo.modo === 'nube' && ctx.sesion.aal !== 'aal2' && !['mfa', 'legal'].includes(ruta)) return ir('mfa');
    if (ctx.sesion && ctx.repo.modo === 'nube' && ctx.sesion.aal === 'aal2' && sessionStorage.getItem('ledger_recuperando') && ruta !== 'nueva-clave') return ir('nueva-clave');
    if (ctx.sesion && ctx.repo.modo === 'nube' && !ctx.consentido && !['consentimiento', 'legal', 'mfa', 'acceso'].includes(ruta)) {
      ctx.consentido = await ctx.repo.tieneConsentimiento(VERSION_LEGAL);
      if (!ctx.consentido) return ir('consentimiento');
    }
    await cargarReglasDelEjercicio();
    await cargarAnuncios();
    if (ruta === 'nueva-clave') return raiz.replaceChildren(vistaNuevaClave(ctx));
    if (ruta === 'consentimiento') return raiz.replaceChildren(vistaConsentimiento(ctx));
    if (ruta === 'acceso') return raiz.replaceChildren(...vistaAcceso(ctx, entrarModoLocal));
    if (ruta === 'mfa') return raiz.replaceChildren(await vistaMfa(ctx));
    if (!RUTAS[ruta]) return ir('panel');
    if (ctx.sesion) await refrescar();
    if (!ctx.sesion) return raiz.replaceChildren(h('main', { id: 'principal' }, h('p', null, h('a', { href: '#/acceso', class: 'ind' }, icono('arrow-left'), ' Volver al acceso')), await RUTAS[ruta].v(ctx)));
    // La cuenta administradora gestiona la plataforma; no usa el servicio (para eso se crea otra cuenta).
    if (ctx.esAdmin && !['admin', 'legal'].includes(ruta)) return ir('admin');
    if (!ctx.actual && ruta !== 'perfil' && ruta !== 'legal' && !(ruta === 'admin' && ctx.esAdmin)) { toast('Primero crea tu perfil tributario: sin él no hay datos que mostrar.', true); return ir('perfil'); }
    const cuerpo = await RUTAS[ruta].v(ctx);
    raiz.replaceChildren(...cascaron(RUTAS[ruta].t, cuerpo, ruta).filter(Boolean));
    alinearTablas(raiz);
    aplicarFocoTutorial();
    document.title = `${RUTAS[ruta].t} · Ledger`;
    window.scrollTo(0, 0);
  } catch (e) {
    console.error(e);
    toast(e.message || 'Ocurrió un error', true);
  }
}

async function entrarModoLocal(conEjemplo = false) {
  ctx.repo = repoLocal;
  localStorage.setItem('ledger_modo', 'local');
  ctx.sesion = await ctx.repo.sesion();
  if (conEjemplo === true && !(await ctx.repo.listarContribuyentes()).length) {
    try { const c = await cargarEjemplo(ctx.repo); sessionStorage.setItem('ledger_actual', c.id); localStorage.setItem('ledger:demo', c.id); iniciarTutorial(0); toast('Demo lista: sigue la guía con datos ficticios.'); } catch (e) { toast(e.message, true); }
  } else if (conEjemplo === true && localStorage.getItem('ledger:demo')) iniciarTutorial(0);
  ir('panel');
}

async function arrancar() {
  try { await cargarDatosBase(); } catch (e) { raiz.textContent = e.message; return; }
  const preferLocal = localStorage.getItem('ledger_modo') === 'local';
  ctx.repo = disponible() && !preferLocal ? crearRepoSupabase() : repoLocal;
  ctx.cambiarModo = (modo) => {
    if (modo === 'nube') { localStorage.removeItem('ledger_modo'); location.hash = '#/acceso'; location.reload(); }
  };
  ctx.nubeDisponible = disponible();
  const engancharAuth = () => ctx.repo.sb.auth.onAuthStateChange((evento) => {
    if (evento === 'PASSWORD_RECOVERY') { sessionStorage.setItem('ledger_recuperando', '1'); ctx.sesion = null; setTimeout(route, 0); }
    if (evento === 'SIGNED_OUT') {
      ctx.sesion = null; ctx.consentido = false; ctx.remotasCargadas = false; ctx.esAdmin = false;
      ctx.cargador = crearCargador(ctx.leerJson, ctx.aniosBase); ctx.anios = aniosSelector(ctx.aniosBase);
    }
  });
  if (ctx.repo.modo === 'nube') engancharAuth();
  // Si el navegador quedó en «modo local» (por probar la demo) y la persona quiere entrar con su cuenta, pasa a la nube sin recargar.
  ctx.usarNube = () => {
    if (ctx.repo.modo === 'nube') return true;
    if (!disponible()) return false;
    localStorage.removeItem('ledger_modo');
    sessionStorage.removeItem('ledger_actual');
    ctx.repo = crearRepoSupabase();
    ctx.sesion = null;
    engancharAuth();
    return true;
  };
  window.addEventListener('hashchange', route);
  route();
}
arrancar();
