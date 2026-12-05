import { acumular } from './acumulados.js';
import { evaluarRegimenes, tieneTerceraCategoria } from './elegibilidad.js';
import { compararRegimenes } from './comparar.js';
import { calcularEjercicio, estadoSuspension, estimarRentaTrabajo, calcularPrimera, calcularSegunda } from './calculo.js';
import { resumenCategorias } from './resumen.js';
import { generarAlertas, medidoresLimites } from './alertas.js';
import { parsePeriodo } from './util.js';
import { alertaLibros } from './gestion.js';

export * from './util.js';
export * from './acumulados.js';
export * from './elegibilidad.js';
export * from './calculo.js';
export * from './comparar.js';
export * from './alertas.js';
export * from './calendario.js';
export * from './clasificar.js';
export * from './resumen.js';
export * from './gestion.js';

/** Ejercicio a analizar: el año del último registro; si no hay registros, el año de "hoy". */
export function ejercicioDe(registros, hoy) {
  const anios = (registros || []).map((r) => parsePeriodo(r.periodo).anio);
  return anios.length ? Math.max(...anios) : hoy.getFullYear();
}

/** Análisis completo de un contribuyente. Función pura: mismos datos, mismo resultado. */
export function analizar(perfil, registros, reglas, hoy = new Date(), ejercicioPedido = null) {
  const ejercicio = ejercicioPedido || ejercicioDe(registros, hoy);
  const acum = acumular(registros, perfil, ejercicio);
  const elegib = evaluarRegimenes(perfil, acum, reglas);
  const comparacion = compararRegimenes(acum, elegib, reglas);
  const regimenActual = perfil.regimen_actual || null;
  const calculos = regimenActual && tieneTerceraCategoria(perfil)
    ? calcularEjercicio(regimenActual, acum.registros, perfil.coeficiente, reglas)
    : [];
  const medidores = regimenActual && tieneTerceraCategoria(perfil) ? medidoresLimites(regimenActual, perfil, acum, reglas) : [];
  const alertas = generarAlertas({ perfil, acum, elegib, comparacion, reglas, hoy, regimenActual });
  const libros = regimenActual && tieneTerceraCategoria(perfil) ? alertaLibros(regimenActual, acum, reglas) : null;
  if (libros) alertas.push(libros);
  const suspension = (perfil.rentas || []).includes('4') ? estadoSuspension(acum, false, reglas) : null;
  const trabajo = (perfil.rentas || []).some((r) => r === '4' || r === '5')
    ? estimarRentaTrabajo({
        ingresos_4ta: acum.proy_ingresos_4ta || acum.ingresos_4ta,
        ingresos_5ta: acum.proy_ingresos_5ta || acum.ingresos_5ta,
        retenciones_4ta: acum.retenciones_4ta,
      }, reglas)
    : null;
  const primera = (perfil.rentas || []).includes('1') ? calcularPrimera(acum.alquileres_1ra, reglas) : null;
  const segunda = (perfil.rentas || []).includes('2') ? calcularSegunda(acum.registros, reglas) : null;
  const res = { ejercicio, acum, elegib, comparacion, calculos, medidores, alertas, suspension, trabajo, primera, segunda };
  res.resumen = resumenCategorias(perfil, res, reglas);
  return res;
}
