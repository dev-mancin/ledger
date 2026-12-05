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
  return { obligaciones, vencs, avisos };
}
