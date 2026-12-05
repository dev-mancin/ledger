import { h, campo, soles, toast, nombrePeriodo, alerta } from '../ui.js';
import { cajaYReserva, regularizacionAnual, detectarInconsistencias, tieneTerceraCategoria, aISO } from '../engine/index.js';
import { cargarAnalisis, cargarGestion } from './comun.js';

export async function vistaCaja(ctx) {
  const p = ctx.actual;
  const edita = p.permiso === 'edicion';
  const hoy = new Date();
  const { registros, res } = await cargarAnalisis(ctx, hoy);
  if (!tieneTerceraCategoria(p)) return h('div', null, h('h1', null, 'Caja e IGV'), h('div', { class: 'alerta' }, 'Esta sección es para negocios (3ª categoría). Tus fuentes de ingreso no incluyen una.'));
  const { obligaciones } = await cargarGestion(ctx, hoy);
  const compras = await ctx.repo.listarCompras(p.id);
  const recargar = () => window.dispatchEvent(new HashChangeEvent('hashchange'));

  // ---- Caja vs. reserva ----
  const caja = cajaYReserva({ saldo_caja: p.saldo_caja, detracciones_depositadas: res.acum.detracciones_depositadas, detracciones_usadas: res.acum.detracciones_usadas, calculos: res.calculos, obligaciones });
  const saldo = h('input', { type: 'number', min: 0, max: 99999999999, step: '0.01', value: p.saldo_caja || '' });
  const guardarCaja = async (e) => {
    e.preventDefault();
    try { const g = await ctx.repo.guardarContribuyente({ id: p.id, saldo_caja: Number(saldo.value) || 0, saldo_caja_fecha: aISO(hoy) }); ctx.actual = { ...p, ...g, mi_rol: p.mi_rol, permiso: p.permiso }; toast('Saldo guardado.'); recargar(); } catch (err) { toast(err.message, true); }
  };
  const cardCaja = h('div', { class: 'card' }, h('h2', null, 'Tu caja real vs. el dinero de SUNAT'),
    h('p', { class: 'mut' }, 'Lo que tienes en caja y bancos no es todo tuyo: parte son impuestos ya generados que aún no pagas. Ledger separa el dinero reservado para impuestos.'),
    edita ? h('form', { class: 'fila', onsubmit: guardarCaja }, campo('Saldo en caja y bancos hoy (S/)', saldo, p.saldo_caja_fecha ? `Actualizado el ${p.saldo_caja_fecha}` : 'Aún no registrado'), h('button', { type: 'submit' }, 'Guardar saldo')) : null,
    h('div', { class: 'grid' },
      h('div', null, h('div', { class: 'mut' }, 'Caja registrada'), h('div', { class: 'grande' }, soles(caja.caja))),
      h('div', null, h('div', { class: 'mut' }, 'Impuestos pendientes de pago'), h('div', { class: 'grande' }, soles(caja.reserva))),
      h('div', null, h('div', { class: 'mut' }, 'Fondo de detracciones'), h('div', { class: 'grande' }, soles(caja.fondo_detracciones))),
      h('div', null, h('div', { class: 'mut' }, 'Disponible real'), h('div', { class: 'grande' }, soles(caja.disponible)))),
    caja.alcanza ? h('p', { class: 'mut' }, 'Tu caja cubre los impuestos pendientes. El fondo de detracciones solo puede usarse para pagar tributos.')
      : h('div', { class: 'alerta critico' }, h('b', null, `Te faltan ${soles(caja.faltante)} para pagar tus impuestos pendientes`), 'Aparta dinero antes de la fecha de vencimiento para evitar intereses y multas.'),
    caja.pendientes.length ? h('ul', null, caja.pendientes.map((x) => h('li', null, `${nombrePeriodo(x.periodo)}: ${soles(x.total)}`))) : h('p', { class: 'mut' }, 'No hay periodos con impuesto pendiente (según lo que marcaste en Obligaciones).'));

  // ---- IGV mes a mes ----
  const igvFilas = res.calculos.filter((c) => c.igv);
  const cardIgv = h('div', { class: 'card tablaw' }, h('h2', null, 'IGV mes a mes y saldo a favor'),
    igvFilas.length ? h('table', null, h('thead', null, h('tr', null, ['Periodo', 'IGV ventas', 'IGV compras', 'Saldo anterior', 'Retenciones', 'Percepciones', 'A pagar', 'Saldo a favor'].map((t) => h('th', { class: 'n' }, t)))),
      h('tbody', null, igvFilas.map((c) => h('tr', null, h('td', null, nombrePeriodo(c.periodo)), [c.igv.ventas, c.igv.compras, c.igv.saldo_previo, c.igv.retenciones, c.igv.percepciones, c.igv.a_pagar, c.igv.saldo_favor].map((v) => h('td', { class: 'n' }, soles(v))))))) : h('p', { class: 'mut' }, 'Aún no hay meses con IGV (régimen NRUS o sin registros).'),
    h('p', { class: 'mut' }, 'El saldo a favor, las retenciones y las percepciones del mes se aplican contra el IGV a pagar y el sobrante pasa al mes siguiente.'));

  // ---- Regularización anual ----
  let cardAnual;
  if (p.regimen_actual === 'RMT' || p.regimen_actual === 'RG') {
    const pagosCuenta = res.calculos.reduce((t, c) => t + (c.conceptos.find((x) => x.id === 'renta') || { monto: 0 }).monto, 0);
    const mk = (v) => h('input', { type: 'number', min: 0, max: 99999999999, step: '0.01', value: Math.round(v * 100) / 100 });
    const iIng = mk(res.acum.ingresos); const iCos = mk(res.acum.compras + res.acum.gastos); const iPag = mk(pagosCuenta); const iSal = mk(0); const iRet = mk(0);
    const salida = h('div');
    const calc = () => {
      const r = regularizacionAnual(p.regimen_actual, { ingresos: Number(iIng.value), costos_gastos: Number(iCos.value), pagos_cuenta: Number(iPag.value), saldo_favor_anterior: Number(iSal.value), retenciones_renta: Number(iRet.value) }, ctx.reglas);
      salida.replaceChildren(h('div', { class: 'grid' },
        h('div', null, h('div', { class: 'mut' }, 'Renta neta estimada'), h('div', { class: 'grande' }, soles(r.renta_neta))),
        h('div', null, h('div', { class: 'mut' }, 'Impuesto anual'), h('div', { class: 'grande' }, soles(r.impuesto))),
        h('div', null, h('div', { class: 'mut' }, r.a_favor > 0 ? 'Saldo a favor' : 'Regularización a pagar'), h('div', { class: 'grande' }, soles(r.a_favor > 0 ? r.a_favor : r.a_pagar)))),
      ...r.notas.map((n) => h('p', { class: 'mut' }, '• ', n)));
    };
    [iIng, iCos, iPag, iSal, iRet].forEach((i) => i.addEventListener('input', calc));
    calc();
    cardAnual = h('div', { class: 'card' }, h('h2', null, `Regularización anual de la 3ª – ejercicio ${ctx.ejercicio}`),
      h('p', { class: 'mut' }, `Al cierre del año se compara el impuesto anual (${p.regimen_actual === 'RMT' ? '10% hasta 15 UIT y 29.5% el exceso' : '29.5%'}) con los pagos a cuenta que hiciste. Ajusta los datos; por defecto se toman de tus registros.`),
      h('div', { class: 'grid2' }, campo('Ingresos netos del año', iIng), campo('Costos y gastos deducibles', iCos, 'Compras + gastos que registraste; tu contador ajusta lo no deducible'), campo('Pagos a cuenta del año', iPag), campo('Saldo a favor de años anteriores', iSal), campo('Retenciones de renta que te hicieron', iRet)),
      salida);
  } else {
    cardAnual = h('div', { class: 'card' }, h('h2', null, 'Regularización anual de la 3ª'), h('p', { class: 'mut' }, regularizacionAnual(p.regimen_actual, {}, ctx.reglas).motivo));
  }

  // ---- Inconsistencias ----
  const inc = [...res.alertas.filter((a) => ['datos_desactualizados'].includes(a.codigo)),
    ...detectarInconsistencias({ perfil: p, registros, comprasDetalle: compras, obligaciones, calculos: res.calculos, reglas: ctx.reglas, hoy })];
  const advertenciasIGV = [...new Set(res.calculos.flatMap((c) => c.advertencias))];
  const cardInc = h('div', { class: 'card' }, h('h2', null, 'Inconsistencias detectadas'),
    inc.length ? inc.map(alerta) : h('p', { class: 'mut' }, 'No se detectaron inconsistencias con los datos registrados.'),
    advertenciasIGV.length ? h('ul', { class: 'mut' }, advertenciasIGV.map((a) => h('li', null, a))) : null);

  return h('div', null, h('h1', null, 'Caja, IGV y cierre anual'), cardCaja, cardIgv, cardAnual, cardInc);
}
