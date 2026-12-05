import { r2, num, aplicarEscala } from './util.js';
import { categoriaNRUS } from './calculo.js';

const ORDEN = ['NRUS', 'RER', 'RMT', 'RG'];

/**
 * Estima la carga anual de impuesto a la renta en cada régimen elegible y recomienda el más barato.
 * Es una estimación: usa la proyección anual y toma como renta neta = ingresos - compras - gastos.
 * No incluye IGV (se traslada al cliente) ni los costos de cumplimiento (libros, facturación electrónica).
 */
export function compararRegimenes(acum, elegib, reglas) {
  const ing = acum.proy_ingresos || acum.ingresos;
  const comp = acum.proy_compras || acum.compras;
  const gas = acum.proy_gastos || acum.gastos;
  const rentaNeta = Math.max(0, ing - comp - gas);

  const opciones = [];
  for (const reg of ORDEN) {
    if (!elegib[reg] || !elegib[reg].elegible) continue;
    let costo = null;
    let supuesto = '';
    if (reg === 'NRUS') {
      const mensual = Math.max(ing / 12, comp / 12, acum.max_mensual_ingresos, acum.max_mensual_compras);
      const cat = categoriaNRUS(mensual, 0, reglas);
      if (!cat) continue;
      costo = cat.cuota * 12;
      supuesto = `Cuota fija de la categoría ${cat.cat} durante 12 meses`;
    } else if (reg === 'RER') {
      costo = ing * reglas.rer.tasa_renta;
      supuesto = '1.5% de los ingresos netos del año (pago cancelatorio)';
    } else if (reg === 'RMT') {
      costo = aplicarEscala(rentaNeta, reglas.rmt.escala, reglas.uit);
      supuesto = 'Escala de 10% y 29.5% sobre la renta neta estimada (ingresos − compras − gastos)';
    } else {
      costo = rentaNeta * reglas.rg.tasa_renta;
      supuesto = '29.5% sobre la renta neta estimada (ingresos − compras − gastos)';
    }
    opciones.push({ regimen: reg, costo_anual: r2(costo), supuesto });
  }
  opciones.sort((a, b) => a.costo_anual - b.costo_anual || ORDEN.indexOf(a.regimen) - ORDEN.indexOf(b.regimen));
  const recomendado = opciones.length ? opciones[0].regimen : null;
  return { ingresos_anuales: r2(ing), renta_neta_estimada: r2(rentaNeta), opciones, recomendado };
}

/** ¿Cuándo se puede cambiar de régimen? Reglas de SUNAT Emprender y arts. 119, 121 y 122 LIR. */
export function cuandoPuedeCambiar(actual, destino) {
  if (actual === destino) return 'ya_en_regimen';
  if (actual === 'NRUS') return 'cualquier_mes';
  if (actual === 'RER' && (destino === 'RMT' || destino === 'RG')) return 'cualquier_mes';
  return 'enero';
}

export const TEXTO_CAMBIO = {
  cualquier_mes: 'puedes cambiarte en cualquier mes del ejercicio, con la declaración que corresponda',
  enero: 'solo puedes cambiarte con la declaración del periodo de enero',
  ya_en_regimen: 'ya estás en este régimen',
};

export { ORDEN as ORDEN_REGIMENES };
export const _num = num;
