import { r2, num, aplicarEscala } from './util.js';

/** Categoría del NRUS para un mes: la mayor entre ingresos y compras mensuales. */
export function categoriaNRUS(ingresos, compras, reglas) {
  const m = Math.max(num(ingresos), num(compras));
  return reglas.nrus.categorias.find((c) => m <= c.hasta) || null;
}

/**
 * Calcula lo que corresponde pagar en un mes de 3ª categoría.
 * ctx: { ingresos_previos_ejercicio, saldo_igv_previo, coeficiente }
 * No genera códigos de tributo (no verificados). El pago se hace en los canales de SUNAT.
 */
export function calcularMes(regimen, reg, ctx, reglas) {
  const ing = num(reg.ingresos);
  const comp = num(reg.compras);
  const out = { regimen, periodo: reg.periodo, conceptos: [], total: 0, advertencias: [], igv: null, saldo_igv_siguiente: 0 };

  if (regimen === 'NRUS') {
    let cat = categoriaNRUS(ing, comp, reglas);
    if (!cat) {
      cat = reglas.nrus.categorias[reglas.nrus.categorias.length - 1];
      out.advertencias.push('Superaste el tope mensual del NRUS: este mes ya no corresponde estar en este régimen.');
    }
    out.conceptos.push({ id: 'cuota_nrus', texto: `Cuota Nuevo RUS – categoría ${cat.cat}`, monto: cat.cuota });
    out.total = cat.cuota;
    return out;
  }

  // IGV (RER, RMT y RG)
  const estimadoVentas = reg.igv_ventas == null || reg.igv_ventas === '';
  const estimadoCompras = reg.igv_compras == null || reg.igv_compras === '';
  const igvVentas = estimadoVentas ? r2(ing * reglas.tasa_igv) : num(reg.igv_ventas);
  const igvCompras = estimadoCompras ? r2(comp * reglas.tasa_igv) : num(reg.igv_compras);
  if (estimadoVentas || estimadoCompras) {
    out.advertencias.push('El IGV se estimó con 18% sobre tus ingresos y compras. Ingresa el IGV real de tus comprobantes para mayor exactitud.');
  }
  const previo = num(ctx.saldo_igv_previo);
  const retenciones = num(reg.retenciones_igv);
  const percepciones = num(reg.percepciones_igv);
  const neto = r2(igvVentas - igvCompras - previo - retenciones - percepciones);
  const aPagar = Math.max(0, neto);
  const saldoFavor = Math.max(0, -neto);
  out.igv = { ventas: igvVentas, compras: igvCompras, saldo_previo: previo, retenciones, percepciones, a_pagar: aPagar, saldo_favor: saldoFavor };
  out.saldo_igv_siguiente = saldoFavor;
  out.conceptos.push({ id: 'igv', texto: 'IGV del mes (incluye IPM)', monto: aPagar });

  // Renta mensual
  let tasa;
  let nota = '';
  if (regimen === 'RER') {
    tasa = reglas.rer.tasa_renta;
    nota = '1.5% de los ingresos netos del mes (RER)';
  } else if (regimen === 'RMT') {
    const acumulado = num(ctx.ingresos_previos_ejercicio) + ing;
    const tramo = reglas.rmt.tramo_pago_cuenta_uit * reglas.uit;
    if (acumulado <= tramo) {
      tasa = reglas.rmt.tasa_pago_cuenta_bajo;
      nota = `1% de los ingresos netos del mes (ingresos del año hasta ${reglas.rmt.tramo_pago_cuenta_uit} UIT)`;
    } else {
      tasa = Math.max(reglas.rmt.tasa_pago_cuenta_minima_alto, num(ctx.coeficiente));
      nota = 'Pago a cuenta sobre 300 UIT: el mayor entre el coeficiente y 1.5% (art. 85 LIR)';
      if (!num(ctx.coeficiente)) {
        out.advertencias.push('Superaste 300 UIT de ingresos en el año: el pago a cuenta es el mayor entre tu coeficiente y 1.5%. Ingresa tu coeficiente en el perfil; mientras tanto se usa 1.5%.');
      }
    }
  } else {
    tasa = Math.max(reglas.rg.pago_cuenta_minimo, num(ctx.coeficiente));
    nota = 'Mayor entre el coeficiente y 1.5% de los ingresos netos del mes (RG)';
    if (!num(ctx.coeficiente)) {
      out.advertencias.push('En el Régimen General el pago a cuenta usa tu coeficiente si es mayor que 1.5%. Ingresa tu coeficiente en el perfil; mientras tanto se usa 1.5%.');
    }
  }
  const renta = r2(ing * tasa);
  out.conceptos.push({ id: 'renta', texto: `Pago a cuenta del Impuesto a la Renta – ${nota}`, monto: renta, base: ing, tasa });
  out.total = r2(aPagar + renta);
  return out;
}

/** Calcula todos los meses de un ejercicio en orden, arrastrando saldo de IGV y acumulado de ingresos. */
export function calcularEjercicio(regimen, registros, coeficiente, reglas) {
  const orden = [...registros].sort((a, b) => a.periodo.localeCompare(b.periodo));
  let saldo = 0;
  let previos = 0;
  return orden.map((reg) => {
    const m = calcularMes(regimen, reg, { saldo_igv_previo: saldo, ingresos_previos_ejercicio: previos, coeficiente }, reglas);
    saldo = m.saldo_igv_siguiente;
    previos += num(reg.ingresos);
    return m;
  });
}

/** 1ª categoría: 5% efectivo sobre la renta bruta mensual de alquileres. */
export function calcularPrimera(alquileres, reglas) {
  return r2(num(alquileres) * reglas.primera_categoria.tasa_efectiva_sobre_renta_bruta);
}

/** 2ª categoría de un mes: 20% de deducción y 6.25% sobre la renta neta (5% efectivo); dividendos al 5% sin deducción. Art. 36 y 52-A TUO LIR. */
export function calcularSegundaMes(reg, reglas) {
  const s = reglas.segunda_categoria;
  const base = r2(num(reg.intereses) + num(reg.regalias) + num(reg.alquiler_muebles) + num(reg.ganancia_capital));
  const deduccion = r2(base * s.deduccion);
  const neta = r2(base - deduccion);
  const sobreNeta = r2(neta * s.tasa_renta_neta);
  const dividendos = r2(num(reg.dividendos) * s.tasa_dividendos);
  const bruto = r2(sobreNeta + dividendos);
  const retenciones = r2(num(reg.retenciones_2da));
  const saldo = r2(bruto - retenciones);
  return { periodo: reg.periodo, base, deduccion, neta, impuesto_renta_neta: sobreNeta, impuesto_dividendos: dividendos, impuesto: bruto, retenciones, total: Math.max(0, saldo), a_favor: Math.max(0, -saldo) };
}

/** 2ª categoría de todos los meses de un ejercicio, con totales. */
export function calcularSegunda(registros, reglas) {
  const meses = [...registros].sort((a, b) => a.periodo.localeCompare(b.periodo)).map((r) => calcularSegundaMes(r, reglas));
  const suma = (k) => r2(meses.reduce((t, m) => t + m[k], 0));
  return { meses, totales: { base: suma('base'), impuesto: suma('impuesto'), retenciones: suma('retenciones'), a_pagar: suma('total') } };
}

/**
 * Estimación anual de rentas de trabajo (4ª y 5ª). Referencial: no reemplaza la declaración anual.
 * datos: { ingresos_4ta, ingresos_5ta, deducciones_adicionales, retenciones_4ta, retenciones_5ta, pagos_cuenta }
 */
export function estimarRentaTrabajo(datos, reglas) {
  const uit = reglas.uit;
  const t = reglas.trabajo;
  const i4 = num(datos.ingresos_4ta);
  const i5 = num(datos.ingresos_5ta);
  const bruta = r2(i4 + i5);
  const ded20 = r2(Math.min(i4 * (t.deduccion_4ta_tasa ?? 0.2), t.deduccion_20pct_4ta_tope_uit * uit));
  const antesFija = Math.max(0, bruta - ded20);
  const dedFija = r2(Math.min(t.deduccion_fija_uit * uit, antesFija));
  const dedAdic = r2(Math.min(num(datos.deducciones_adicionales), t.deduccion_adicional_tope_uit * uit, Math.max(0, antesFija - dedFija)));
  const neta = r2(Math.max(0, antesFija - dedFija - dedAdic));
  const impuesto = aplicarEscala(neta, t.escala, uit);
  const creditos = r2(num(datos.retenciones_4ta) + num(datos.retenciones_5ta) + num(datos.pagos_cuenta));
  const saldo = r2(impuesto - creditos);
  return { bruta, ded20, dedFija, dedAdic, neta, impuesto, creditos, saldo, a_pagar: Math.max(0, saldo), a_favor: Math.max(0, -saldo) };
}

/** Estado de la suspensión de retenciones de 4ª para el ejercicio. */
export function estadoSuspension(acum, directores, reglas) {
  const s = reglas.trabajo.suspension;
  const limMes = directores ? s.directores_mensual : s.mensual;
  const limAnio = directores ? s.directores_anual : s.anual;
  const total = acum.ingresos_4ta + acum.ingresos_5ta;
  const proy = acum.proy_ingresos_4ta + acum.proy_ingresos_5ta;
  const maxMes = Math.max(0, ...acum.registros.map((r) => num(r.ingresos_4ta) + num(r.ingresos_5ta)));
  return {
    limite_mensual: limMes,
    limite_anual: limAnio,
    max_mensual: r2(maxMes),
    total_anual: r2(total),
    proyeccion_anual: r2(proy),
    puede_solicitar: proy <= limAnio && maxMes <= limMes,
    supera_mensual: maxMes > limMes,
    supera_anual_proyectado: proy > limAnio,
  };
}
