import { h, toast, avisoLegal, marcaLedger, botonTema } from './ui.js';
import { icono } from './icons.js';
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
import { vistaAdmin } from './views/admin.js';
import { cargarEjemplo } from './data/ejemplo.js';
import { elegirRemotos } from './data/validacion.js';
import { vistaCaja } from './views/caja.js';
import { vistaCompras } from './views/compras.js';
import { vistaInforme } from './views/informe.js';
import { vistaCompartir } from './views/compartir.js';
import { vistaReglas, vistaLegal } from './views/info.js';

const raiz = document.getElementById('raiz');
const ctx = { repo: null, reglas: null, cronograma: null, cargador: null, anios: [], ejercicio: new Date().getFullYear(), consentido: false, contribuyentes: [], actual: null, sesion: null, ir, refrescar };

const RUTAS = {
  panel: { t: 'Panel', v: vistaPanel },
  inicio: { t: 'Inicio · 3ª', v: vistaInicio }, resumen: { t: 'Resumen', v: vistaResumen }, fuentes: { t: 'Ingresos', v: vistaFuentes }, registros: { t: 'Registros', v: vistaRegistros },
  simulador: { t: 'Régimen 3ª', v: vistaSimulador }, trabajo: { t: '1ª · 4ª · 5ª', v: vistaTrabajo }, capital: { t: '2ª Capital', v: vistaCapital },
  calendario: { t: 'Obligaciones', v: vistaCalendario }, caja: { t: 'Caja e IGV', v: vistaCaja }, compras: { t: 'Compras', v: vistaCompras }, informe: { t: 'Informe', v: vistaInforme }, perfil: { t: 'Perfil', v: vistaPerfil },
  admin: { t: 'Admin', v: vistaAdmin }, compartir: { t: 'Contador', v: vistaCompartir }, cuenta: { t: 'Cuenta', v: vistaCuenta }, reglas: { t: 'Reglas', v: vistaReglas }, legal: { t: 'Legal', v: vistaLegal },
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
  if (ctx.remotasCargadas || ctx.repo.modo !== 'nube' || !ctx.sesion || ctx.sesion.aal !== 'aal2') return;
  ctx.remotasCargadas = true;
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

function cascaron(titulo, contenido, ruta) {
  const menu = h('nav', { class: 'menu', id: 'menu-principal', 'aria-label': 'Principal' },
    Object.entries(RUTAS).filter(([k]) => !['legal', 'reglas'].includes(k) && (k !== 'admin' || ctx.esAdmin)).map(([k, r]) =>
      h('a', { href: `#/${k}`, class: `${k === ruta ? 'act' : ''}${ctx.actual || k === 'perfil' ? '' : ' off'}`.trim(), title: ctx.actual || k === 'perfil' ? null : 'Primero crea tu perfil', 'aria-current': k === ruta ? 'page' : null }, r.t)));
  const selector = ctx.contribuyentes.length > 1 ? h('select', {
    'aria-label': 'Contribuyente', onchange: (e) => { sessionStorage.setItem('ledger_actual', e.target.value); route(); },
  }, ctx.contribuyentes.map((c) => h('option', { value: c.id, selected: ctx.actual && c.id === ctx.actual.id }, c.nombre))) : null;
  const anio = h('select', { 'aria-label': 'Ejercicio (año)', onchange: (e) => { ctx.ejercicio = Number(e.target.value); sessionStorage.setItem('ledger_ejercicio', String(ctx.ejercicio)); route(); } },
    ctx.anios.map((x) => h('option', { value: x, selected: x === ctx.ejercicio }, `Ejercicio ${x}`)));
  const salir = h('button', { class: 'sec', onclick: async () => {
    await ctx.repo.cerrarSesion(); ctx.sesion = null;
    if (ctx.repo.modo === 'local') { localStorage.removeItem('ledger_modo'); location.hash = '#/acceso'; location.reload(); } else ir('acceso');
  } },
    ctx.repo.modo === 'local' ? 'Salir del modo local' : 'Cerrar sesión');
  return [
    h('header', { class: 'top' }, marcaLedger(),
      h('button', { type: 'button', class: 'menu-btn sec', 'aria-controls': 'menu-principal', 'aria-expanded': 'false', onclick: (e) => { const ab = menu.classList.toggle('abierto'); e.currentTarget.setAttribute('aria-expanded', ab ? 'true' : 'false'); } }, icono('menu'), ' Menú'), menu, selector, anio, botonTema(), salir),
    h('main', { id: 'principal' }, avisoLegal(), ctx.reglas.provisional ? h('div', { class: 'alerta aviso' }, h('b', null, 'Reglas provisionales'), MENSAJE_PROVISIONAL(ctx.reglas)) : null, contenido),
    h('footer', null, `Datos en: ${ctx.repo.modo === 'local' ? 'este navegador (modo local, no se comparte)' : 'la nube con aislamiento por contribuyente'}. `,
      h('a', { href: '#/reglas' }, 'Reglas y fuentes'), ' · ', h('a', { href: '#/legal' }, 'Privacidad y términos')),
  ];
}

async function route() {
  const ruta = (location.hash.replace(/^#\//, '') || 'panel').split('?')[0];
  try {
    if (!ctx.sesion) ctx.sesion = await ctx.repo.sesion();
    if (!ctx.sesion && !['acceso', 'legal', 'reglas'].includes(ruta)) return ir('acceso');
    if (ctx.sesion && ctx.repo.modo === 'nube' && ctx.sesion.aal !== 'aal2' && !['mfa', 'legal', 'reglas'].includes(ruta)) return ir('mfa');
    if (ctx.sesion && ctx.repo.modo === 'nube' && ctx.sesion.aal === 'aal2' && sessionStorage.getItem('ledger_recuperando') && ruta !== 'nueva-clave') return ir('nueva-clave');
    if (ctx.sesion && ctx.repo.modo === 'nube' && !ctx.consentido && !['consentimiento', 'legal', 'reglas', 'mfa', 'acceso'].includes(ruta)) {
      ctx.consentido = await ctx.repo.tieneConsentimiento(VERSION_LEGAL);
      if (!ctx.consentido) return ir('consentimiento');
    }
    await cargarReglasDelEjercicio();
    if (ruta === 'nueva-clave') return raiz.replaceChildren(vistaNuevaClave(ctx));
    if (ruta === 'consentimiento') return raiz.replaceChildren(vistaConsentimiento(ctx));
    if (ruta === 'acceso') return raiz.replaceChildren(...vistaAcceso(ctx, entrarModoLocal));
    if (ruta === 'mfa') return raiz.replaceChildren(await vistaMfa(ctx));
    if (!RUTAS[ruta]) return ir('panel');
    if (ctx.sesion) await refrescar();
    if (!ctx.sesion) return raiz.replaceChildren(h('main', { id: 'principal' }, h('p', null, h('a', { href: '#/acceso', class: 'ind' }, icono('arrow-left'), ' Volver al acceso')), await RUTAS[ruta].v(ctx)));
    if (!ctx.actual && ruta !== 'perfil' && ruta !== 'legal' && ruta !== 'reglas') { toast('Primero crea tu perfil tributario: sin él no hay datos que mostrar.', true); return ir('perfil'); }
    const cuerpo = await RUTAS[ruta].v(ctx);
    raiz.replaceChildren(...cascaron(RUTAS[ruta].t, cuerpo, ruta));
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
    try { const c = await cargarEjemplo(ctx.repo); sessionStorage.setItem('ledger_actual', c.id); toast('Datos de ejemplo cargados (ficticios).'); } catch (e) { toast(e.message, true); }
  }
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
  if (ctx.repo.modo === 'nube') {
    ctx.repo.sb.auth.onAuthStateChange((evento) => {
      if (evento === 'PASSWORD_RECOVERY') { sessionStorage.setItem('ledger_recuperando', '1'); ctx.sesion = null; setTimeout(route, 0); }
      if (evento === 'SIGNED_OUT') {
        ctx.sesion = null; ctx.consentido = false; ctx.remotasCargadas = false; ctx.esAdmin = false;
        ctx.cargador = crearCargador(ctx.leerJson, ctx.aniosBase); ctx.anios = aniosSelector(ctx.aniosBase);
      }
    });
  }
  window.addEventListener('hashchange', route);
  route();
}
arrancar();
