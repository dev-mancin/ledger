import { num, r2, parsePeriodo, sumar } from './util.js';

/**
 * Acumula los registros mensuales de un ejercicio y proyecta el año.
 *
 * Negocio que empieza a mitad de año: los límites anuales se comparan SIN prorrateo con lo acumulado
 * (criterio conservador) y además se calcula una proyección anualizada sobre los meses transcurridos
 * desde el inicio de actividades. La proyección es una estimación, no una regla legal.
 */
export function acumular(registros, perfil, ejercicio) {
  const delAnio = (registros || [])
    .filter((r) => parsePeriodo(r.periodo).anio === ejercicio)
    .sort((a, b) => a.periodo.localeCompare(b.periodo));

  const acum = {
    ejercicio,
    registros: delAnio,
    meses_con_datos: delAnio.length,
    ingresos: sumar(delAnio, 'ingresos'),
    compras: sumar(delAnio, 'compras'),
    gastos: sumar(delAnio, 'gastos'),
    ingresos_4ta: sumar(delAnio, 'ingresos_4ta'),
    ingresos_5ta: sumar(delAnio, 'ingresos_5ta'),
    alquileres_1ra: sumar(delAnio, 'alquileres_1ra'),
    retenciones_4ta: sumar(delAnio, 'retenciones_4ta'),
    intereses: sumar(delAnio, 'intereses'),
    regalias: sumar(delAnio, 'regalias'),
    dividendos: sumar(delAnio, 'dividendos'),
    alquiler_muebles: sumar(delAnio, 'alquiler_muebles'),
    ganancia_capital: sumar(delAnio, 'ganancia_capital'),
    retenciones_2da: sumar(delAnio, 'retenciones_2da'),
    retenciones_igv: sumar(delAnio, 'retenciones_igv'),
    percepciones_igv: sumar(delAnio, 'percepciones_igv'),
    detracciones_depositadas: sumar(delAnio, 'detracciones_depositadas'),
    detracciones_usadas: sumar(delAnio, 'detracciones_usadas'),
    ingresos_2da: 0,
    max_mensual_ingresos: Math.max(0, ...delAnio.map((r) => num(r.ingresos))),
    max_mensual_compras: Math.max(0, ...delAnio.map((r) => num(r.compras))),
    ultimo_periodo: delAnio.length ? delAnio[delAnio.length - 1].periodo : null,
    meses_transcurridos: 0,
  };

  acum.ingresos_2da = r2(acum.intereses + acum.regalias + acum.dividendos + acum.alquiler_muebles + acum.ganancia_capital);

  if (delAnio.length) {
    const ultimoMes = parsePeriodo(acum.ultimo_periodo).mes;
    let primerMes = 1;
    if (perfil && perfil.inicio_actividades) {
      const ini = parsePeriodo(String(perfil.inicio_actividades).slice(0, 7));
      if (ini.anio === ejercicio) primerMes = ini.mes;
      else if (ini.anio > ejercicio) primerMes = 13; // aún no iniciaba
    }
    acum.meses_transcurridos = Math.max(1, ultimoMes - primerMes + 1);
  }

  const factor = acum.meses_transcurridos ? 12 / acum.meses_transcurridos : 0;
  acum.proy_ingresos = r2(acum.ingresos * factor);
  acum.proy_compras = r2(acum.compras * factor);
  acum.proy_gastos = r2(acum.gastos * factor);
  acum.proy_ingresos_4ta = r2(acum.ingresos_4ta * factor);
  acum.proy_ingresos_5ta = r2(acum.ingresos_5ta * factor);
  return acum;
}
