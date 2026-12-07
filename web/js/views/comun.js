import { analizar, vencimientos, avisosVencimiento, aISO } from '../engine/index.js';

/** Carga registros y ejecuta el análisis del motor para el contribuyente actual. */
export async function cargarAnalisis(ctx, hoy = new Date()) {
  const registros = await ctx.repo.listarRegistros(ctx.actual.id);
  const perfil = { ...ctx.actual, rentas: ctx.actual.rentas || [] };
  return { registros, perfil, res: analizar(perfil, registros, ctx.reglas, hoy, ctx.ejercicio) };
}

/** Vencimientos de un RUC con los cronogramas oficiales del año anterior y del actual (los provisionales no se usan: no son fechas reales). */
export async function vencimientosOficiales(ctx, ruc, buenContribuyente, hoy = new Date()) {
  const anio = hoy.getFullYear();
  const lista = [];
  for (const a of [anio - 1, anio]) {
    const cron = await ctx.cargador.cronograma(a);
    if (cron.provisional || cron.anio_solicitado) continue;
    lista.push(...vencimientos(ruc, buenContribuyente, cron));
  }
  return lista.sort((x, y) => x.vence.localeCompare(y.vence));
}

/** Estado de cumplimiento, vencimientos y avisos 5/2/0 del contribuyente actual. */
export async function cargarGestion(ctx, hoy = new Date()) {
  const lista = await ctx.repo.listarObligaciones(ctx.actual.id);
  const obligaciones = Object.fromEntries(lista.map((o) => [o.periodo, o]));
  const ruc = ctx.actual.ruc;
  const vencs = ruc && /^[0-9]{11}$/.test(ruc) ? await vencimientosOficiales(ctx, ruc, ctx.actual.buen_contribuyente, hoy) : [];
  const avisos = avisosVencimiento(vencs, obligaciones, aISO(hoy));
  programarAvisosNativos(ctx, vencs, obligaciones, hoy);
  return { obligaciones, vencs, avisos };
}

/** En la app de Android: entrega al teléfono los avisos de vencimiento (5 días, 2 días y el mismo día, a las 9:00) para que salgan como notificaciones. */
const DIAS_AVISO = [5, 2, 0];
let ultimoEnvio = '';
export function programarAvisosNativos(ctx, vencs, obligaciones, hoy = new Date()) {
  try {
    if (!window.LedgerNativo || !window.LedgerNativo.programarAvisos || !ctx.actual) return;
    if (localStorage.getItem('ledger:demo') === ctx.actual.id) return; // la demo no genera avisos reales
    const lista = [];
    for (const v of vencs) {
      const o = obligaciones[v.periodo] || {};
      if (o.declaracion === 'presentada' || o.declaracion === 'sin_movimiento') continue;
      const [y, m, d] = v.vence.split('-').map(Number);
      for (const dias of DIAS_AVISO) {
        const t = new Date(y, m - 1, d - dias, 9, 0, 0).getTime();
        if (t <= hoy.getTime()) continue;
        const titulo = dias === 0 ? 'Vence HOY tu declaración' : 'Faltan ' + dias + ' días para declarar';
        lista.push({ id: 'v' + v.periodo + '-' + dias, t, titulo, texto: 'Declaración de ' + v.periodo + (ctx.actual.nombre ? ' · ' + ctx.actual.nombre : '') + '. Vence el ' + v.vence.split('-').reverse().join('/') + '. Declara y paga a tiempo para evitar intereses.' });
      }
    }
    lista.sort((a, b) => a.t - b.t);
    const json = JSON.stringify(lista.slice(0, 60));
    if (json === ultimoEnvio) return;
    ultimoEnvio = json;
    window.LedgerNativo.programarAvisos(json);
  } catch (e) { /* los avisos nunca deben romper la pantalla */ }
}
