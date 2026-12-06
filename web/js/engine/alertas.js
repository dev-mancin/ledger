import { num, r2, NOMBRES_REGIMEN } from './util.js';
import { cuandoPuedeCambiar, TEXTO_CAMBIO, ORDEN_REGIMENES } from './comparar.js';
import { estadoSuspension } from './calculo.js';

const nivelPorUso = (uso, a = {}) => (uso >= 1 ? 'critico' : uso >= (a.umbral_alto ?? 0.9) ? 'alto' : uso >= (a.umbral_aviso ?? 0.7) ? 'aviso' : 'ok');

/** Medidores de límites del régimen actual: cada uno con valor, límite, uso (0-1+) y nivel. */
export function medidoresLimites(regimen, perfil, acum, reglas) {
  const m = [];
  const uit = reglas.uit;
  const add = (id, texto, valor, limite, extra = {}) => {
    const uso = limite > 0 ? num(valor) / limite : 0;
    m.push({ id, texto, valor: r2(valor), limite, uso, nivel: nivelPorUso(uso, reglas.alertas), ...extra });
  };
  if (regimen === 'NRUS') {
    const n = reglas.nrus;
    const tope = n.categorias[n.categorias.length - 1].hasta;
    add('nrus_ing_anual', 'Ingresos del año', acum.ingresos, n.limite_anual_ingresos, { proy: acum.proy_ingresos, anual: true });
    add('nrus_comp_anual', 'Compras del año', acum.compras, n.limite_anual_compras, { proy: acum.proy_compras, anual: true });
    add('nrus_ing_mes', 'Mayor ingreso mensual del año', acum.max_mensual_ingresos, tope);
    add('nrus_comp_mes', 'Mayor compra mensual del año', acum.max_mensual_compras, tope);
    add('nrus_activos', 'Activos fijos (sin predios ni vehículos)', perfil.activos_fijos, n.activos_fijos_max);
  } else if (regimen === 'RER') {
    const n = reglas.rer;
    add('rer_ing', 'Ingresos netos del año', acum.ingresos, n.limite_anual_ingresos, { proy: acum.proy_ingresos, anual: true });
    add('rer_comp', 'Compras del año', acum.compras, n.limite_anual_compras, { proy: acum.proy_compras, anual: true });
    add('rer_activos', 'Activos fijos (sin predios ni vehículos)', perfil.activos_fijos, n.activos_fijos_max);
    add('rer_personal', 'Personas por turno de trabajo', perfil.trabajadores_turno, n.trabajadores_por_turno_max);
  } else if (regimen === 'RMT') {
    const n = reglas.rmt;
    const conjunto = acum.ingresos + (perfil.vinculadas ? num(perfil.ingresos_vinculadas) : 0);
    add('rmt_ing', `Ingresos netos del año${perfil.vinculadas ? ' (con vinculadas)' : ''}`, conjunto, n.limite_uit * uit, { proy: acum.proy_ingresos, anual: true });
  }
  return m;
}

/**
 * Genera la lista de alertas ordenadas por gravedad.
 * entrada: { perfil, acum, elegib, comparacion, reglas, hoy: Date, regimenActual }
 */
export function generarAlertas({ perfil, acum, elegib, comparacion, reglas, hoy, regimenActual }) {
  const alertas = [];
  const push = (nivel, codigo, titulo, detalle) => alertas.push({ nivel, codigo, titulo, detalle });
  const uit = reglas.uit;
  const tieneNegocio = (perfil.rentas || []).includes('3');

  if (tieneNegocio && regimenActual) {
    // 1) Régimen actual ya no corresponde
    const ev = elegib[regimenActual];
    if (ev && !ev.elegible) {
      const destino = comparacion.recomendado && comparacion.recomendado !== regimenActual ? comparacion.recomendado : 'RG';
      const cuando = TEXTO_CAMBIO[cuandoPuedeCambiar(regimenActual, destino)];
      push('critico', 'regimen_no_corresponde',
        `Ya no cumples los requisitos del ${NOMBRES_REGIMEN[regimenActual]}`,
        `${ev.motivos.filter((x) => x.nivel === 'bloquea').map((x) => x.texto).join(' ')} Régimen sugerido: ${NOMBRES_REGIMEN[destino]}; ${cuando}. Confírmalo con tu contador.`);
    }

    // 2) Medidores de límites
    for (const x of medidoresLimites(regimenActual, perfil, acum, reglas)) {
      const pct = Math.round(x.uso * 100);
      if (x.nivel === 'critico') {
        push('critico', `limite_${x.id}`, `Superaste un límite: ${x.texto}`, `Llevas ${pct}% del límite permitido en el ${NOMBRES_REGIMEN[regimenActual]}.`);
      } else if (x.nivel === 'alto' || x.nivel === 'aviso') {
        push(x.nivel === 'alto' ? 'alto' : 'aviso', `limite_${x.id}`, `${x.texto}: ${pct}% del límite`, 'Te acercas al tope de tu régimen. Revisa si te conviene cambiar antes de superarlo.');
      } else if (x.anual && x.proy > x.limite && x.valor <= x.limite) {
        push('aviso', `proy_${x.id}`, `Proyección: ${x.texto.toLowerCase()} superaría el límite`, 'Al ritmo actual superarías el tope antes de terminar el año (estimación, no regla legal).');
      }
    }

    // 3) Tramo de 300 UIT en RMT
    if (regimenActual === 'RMT') {
      const tramo = reglas.rmt.tramo_pago_cuenta_uit * uit;
      if (acum.ingresos > tramo) {
        push('info', 'rmt_300', 'Superaste 300 UIT de ingresos en el año', 'Cambian tu pago a cuenta (mayor entre coeficiente y 1.5%) y los libros que debes llevar.');
      } else if (acum.proy_ingresos > tramo) {
        push('info', 'rmt_300_proy', 'Podrías superar 300 UIT este año', 'Al pasar de 300 UIT cambian el pago a cuenta y los libros obligatorios.');
      }
    }

    // 4) Ventana de enero: cambio hacia un régimen más barato
    const mes = hoy.getMonth();
    if ((mes === 11 || mes === 0) && comparacion.recomendado && comparacion.recomendado !== regimenActual) {
      const actual = comparacion.opciones.find((o) => o.regimen === regimenActual);
      const mejor = comparacion.opciones[0];
      if (actual && mejor && actual.costo_anual - mejor.costo_anual >= 1 && cuandoPuedeCambiar(regimenActual, mejor.regimen) === 'enero') {
        push('info', 'ventana_enero', 'Ventana de enero: podrías pagar menos',
          `Según tus datos, el ${NOMBRES_REGIMEN[mejor.regimen]} costaría unos S/ ${(actual.costo_anual - mejor.costo_anual).toLocaleString('es-PE')} menos al año. Para pasar a ese régimen solo puedes hacerlo con la declaración de enero. Confírmalo con tu contador.`);
      }
    }
  }

  // 5) Datos desactualizados
  const cerrado = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  const clave = `${cerrado.getFullYear()}-${String(cerrado.getMonth() + 1).padStart(2, '0')}`;
  const hay = (acum.registros || []).some((r) => r.periodo === clave);
  if (!hay && (perfil.rentas || []).length) {
    push('aviso', 'datos_desactualizados', `Falta registrar ${clave}`, 'Tus alertas y cálculos pueden estar desactualizados. Registra el mes cerrado.');
  }

  // 6) Suspensión de retenciones de 4ª
  if ((perfil.rentas || []).includes('4') && acum.registros.length) {
    const s = estadoSuspension(acum, false, reglas);
    if (s.supera_mensual) {
      push('aviso', 'suspension_mensual', 'Superaste el ingreso mensual para suspensión de retenciones', `Tu mayor mes llegó a S/ ${s.max_mensual.toLocaleString('es-PE')} y el tope es S/ ${s.limite_mensual.toLocaleString('es-PE')}. Debes reiniciar retenciones y pagos a cuenta.`);
    } else if (s.supera_anual_proyectado) {
      push('aviso', 'suspension_anual', 'Tu proyección anual supera el tope de suspensión', `Proyectas S/ ${s.proyeccion_anual.toLocaleString('es-PE')} y el tope es S/ ${s.limite_anual.toLocaleString('es-PE')}.`);
    }
  }
  const orden = { critico: 0, alto: 1, aviso: 2, info: 3 };
  return alertas.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
}

export { ORDEN_REGIMENES };
