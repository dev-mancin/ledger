// Datos de ejemplo para probar Ledger sin escribir nada. Son inventados (RUC de ejemplo, montos ficticios).
const pad = (m) => String(m).padStart(2, '0');

export async function cargarEjemplo(repo, hoy = new Date()) {
  const anio = hoy.getFullYear();
  const c = await repo.guardarContribuyente({
    nombre: 'Bodega Ejemplo (datos de prueba)', tipo_persona: 'natural', ruc: '20100070970', rentas: ['3'], regimen_actual: 'RMT',
    inicio_actividades: `${anio - 1}-01-01`, trabajadores_turno: 2, activos_fijos: 15000, establecimientos: 1, vinculadas: false, ingresos_vinculadas: 0,
    actividades: [], emite_facturas: true, sucursal_extranjera: false, ley_especial: false, buen_contribuyente: false, coeficiente: null, saldo_caja: 8500, saldo_caja_fecha: `${anio}-${pad(hoy.getMonth() + 1)}-01`,
  });
  const ultimo = Math.max(1, hoy.getMonth()); // meses cerrados del año en curso
  const regs = [];
  for (let m = 1; m <= ultimo; m++) {
    regs.push({ periodo: `${anio}-${pad(m)}`, origen: 'manual', ingresos: 18000 + m * 1200, compras: 8000 + (m % 3) * 900, gastos: 1800, igv_ventas: null, igv_compras: null,
      ingresos_4ta: 0, retenciones_4ta: 0, ingresos_5ta: 0, alquileres_1ra: 0, intereses: 0, regalias: 0, dividendos: 0, alquiler_muebles: 0, ganancia_capital: 0, retenciones_2da: 0,
      retenciones_igv: m === 2 ? 300 : 0, percepciones_igv: 0, detracciones_depositadas: m === 4 ? 900 : 0, detracciones_usadas: 0 });
  }
  await repo.guardarRegistros(c.id, regs);
  await repo.guardarFuente(c.id, { nombre: 'Venta en bodega', origen: 'negocio', documento: 'factura', monto_mensual: 20000, desde: null, tiene_negocio_propio: null, subordinacion: null, es_giro_negocio: null, habitual: null, retiene_inquilino: null });
  for (let m = 1; m <= Math.min(2, ultimo); m++) await repo.guardarObligacion(c.id, { periodo: `${anio}-${pad(m)}`, declaracion: 'presentada', pagado: true, monto_pagado: 0, registros_al_dia: true });
  const mes = `${anio}-${pad(ultimo)}`;
  await repo.guardarCompras(c.id, [
    { periodo: mes, fecha_emision: `${mes}-05`, tipo_doc: '01', serie: 'F001', numero: '101', ruc_proveedor: '20100070970', base: 1000, igv: 180, total: 1180, relacionado_giro: true, medio_pago: 'bancarizado', sujeto_detraccion: false, detraccion_depositada: false },
    { periodo: mes, fecha_emision: `${mes}-09`, tipo_doc: '03', serie: 'B001', numero: '55', ruc_proveedor: '20100070970', base: 100, igv: 18, total: 118, relacionado_giro: true, medio_pago: 'efectivo', sujeto_detraccion: false, detraccion_depositada: false },
    { periodo: mes, fecha_emision: `${mes}-12`, tipo_doc: '01', serie: 'F002', numero: '9', ruc_proveedor: '20100070970', base: 2500, igv: 450, total: 2950, relacionado_giro: null, medio_pago: null, sujeto_detraccion: false, detraccion_depositada: false },
  ]);
  return c;
}
