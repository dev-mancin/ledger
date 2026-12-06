// Gestión tributaria mensual: regularización anual, caja vs. impuestos, avisos de vencimiento, libros por tramo,
// validador de compras, importación SIRE, inconsistencias, calendario ICS y resumen mensual.
// Funciones puras (sin DOM). Todo lo que depende de normas con vigencia dudosa se marca como advertencia.
import { num, r2, aplicarEscala, parsePeriodo, periodoDe } from './util.js';
import { diasHasta } from './calendario.js';

/* ---------------------------------------------------------------- Regularización anual (3ª) */

/**
 * Estimación de la declaración anual de 3ª categoría para RMT y RG. RER y NRUS pagan impuesto definitivo mensual.
 * datos: { ingresos, costos_gastos, pagos_cuenta, saldo_favor_anterior, retenciones_renta }
 */
export function regularizacionAnual(regimen, datos, reglas) {
  if (regimen !== 'RMT' && regimen !== 'RG') {
    return { aplica: false, motivo: regimen === 'RER' || regimen === 'NRUS' ? `En el ${regimen} el impuesto mensual es definitivo: no hay regularización anual de renta.` : 'Elige un régimen en tu perfil.' };
  }
  const utilidad = r2(num(datos.ingresos) - num(datos.costos_gastos));
  const renta_neta = Math.max(0, utilidad);
  const impuesto = regimen === 'RMT'
    ? aplicarEscala(renta_neta, reglas.rmt.escala, reglas.uit)
    : r2(renta_neta * reglas.rg.tasa_renta);
  const creditos = r2(num(datos.pagos_cuenta) + num(datos.saldo_favor_anterior) + num(datos.retenciones_renta));
  const saldo = r2(impuesto - creditos);
  return {
    aplica: true, regimen, utilidad, renta_neta, impuesto, creditos,
    a_pagar: Math.max(0, saldo), a_favor: Math.max(0, -saldo),
    perdida: utilidad < 0 ? Math.abs(utilidad) : 0,
    notas: [
      'Estimación referencial: la renta neta real exige ajustes tributarios (gastos no deducibles, depreciación, provisiones, pérdidas arrastrables) que solo tu contador puede aplicar.',
      'No incluye participación de trabajadores. Si tu pago a cuenta del año fue mayor al impuesto, puedes pedir devolución o compensar.',
      ...(utilidad < 0 ? ['Tienes pérdida tributaria: puede arrastrarse según el sistema que elijas (consulta a tu contador).'] : []),
    ],
  };
}

/* ---------------------------------------------------------------- Caja real vs. impuestos reservados */

/**
 * Cuánto de tu caja ya es de SUNAT. calculos: salida de calcularEjercicio; obligaciones: {periodo: {pagado, declaracion}}.
 * La cuenta de detracciones solo sirve para pagar tributos: se usa primero para cubrir la reserva.
 */
export function cajaYReserva({ saldo_caja, detracciones_depositadas, detracciones_usadas, calculos, obligaciones }) {
  const pendientes = (calculos || []).filter((c) => {
    const o = (obligaciones || {})[c.periodo];
    return !(o && (o.pagado || o.declaracion === 'sin_movimiento')) && c.total > 0;
  });
  const reserva = r2(pendientes.reduce((t, c) => t + c.total, 0));
  const fondo = Math.max(0, r2(num(detracciones_depositadas) - num(detracciones_usadas)));
  const reservaEnCaja = Math.max(0, r2(reserva - fondo));
  const caja = num(saldo_caja);
  return {
    caja, reserva, fondo_detracciones: fondo, reserva_en_caja: reservaEnCaja,
    disponible: r2(caja - reservaEnCaja),
    alcanza: caja >= reservaEnCaja,
    faltante: Math.max(0, r2(reservaEnCaja - caja)),
    pendientes: pendientes.map((c) => ({ periodo: c.periodo, total: c.total })),
  };
}

/* ---------------------------------------------------------------- Avisos 5 / 2 / 0 días y vencidos */

/**
 * vencs: [{periodo (del impuesto), vence}], obligaciones: {periodo: {declaracion, pagado}}.
 * Un periodo con declaración "presentada" o "sin movimiento" no avisa. Con el aviso de 5/2/0 días escala el nivel.
 */
export function avisosVencimiento(vencs, obligaciones, hoyISO, { ventanaDias = 5, retraso = 90 } = {}) {
  const out = [];
  for (const v of vencs) {
    const o = (obligaciones || {})[v.periodo] || {};
    if (o.declaracion === 'presentada' || o.declaracion === 'sin_movimiento') continue;
    const d = diasHasta(v.vence, hoyISO);
    if (d > ventanaDias || d < -retraso) continue;
    const nivel = d < 0 ? 'critico' : d === 0 ? 'critico' : d <= 2 ? 'alto' : 'aviso';
    const titulo = d < 0 ? `Vencida hace ${-d} día${-d === 1 ? '' : 's'}: declaración de ${v.periodo}`
      : d === 0 ? `Vence HOY la declaración de ${v.periodo}` : `Faltan ${d} día${d === 1 ? '' : 's'} para declarar ${v.periodo}`;
    out.push({ nivel, codigo: `venc_${v.periodo}`, titulo, detalle: d < 0 ? 'Declara y paga cuanto antes: los intereses corren por cada día de atraso. Si no tuviste movimiento igual debes declarar en cero.' : `Fecha límite ${v.vence}. Marca la declaración como presentada cuando la hagas.`, dias: d, periodo: v.periodo });
  }
  const orden = { critico: 0, alto: 1, aviso: 2 };
  return out.sort((a, b) => orden[a.nivel] - orden[b.nivel] || a.dias - b.dias);
}

/** Calendario doble: por cada periodo, vencimiento de la declaración y fecha máxima de atraso de los registros electrónicos. */
export function calendarioDoble(vencs, cronogramaRegistros, colRuc, obligaciones) {
  return vencs.map((v) => {
    const o = (obligaciones || {})[v.periodo] || {};
    const reg = cronogramaRegistros && cronogramaRegistros.periodos[v.periodo] ? cronogramaRegistros.periodos[v.periodo][colRuc] : null;
    return { periodo: v.periodo, declaracion_vence: v.vence, registros_vence: reg, declaracion: o.declaracion || 'pendiente', pagado: !!o.pagado, registros_al_dia: !!o.registros_al_dia };
  });
}

const dosD = (n) => String(n).padStart(2, '0');
const icsFecha = (iso) => iso.replace(/-/g, '');
const icsTexto = (t) => String(t).replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');

/**
 * Archivo .ics con recordatorios a 5, 2 y 0 días de cada vencimiento (se cargan en Google Calendar, Outlook, el celular…):
 * así el aviso llega aunque la app esté cerrada. No lleva datos financieros, solo fechas.
 */
export function generarICS(filas, nombre = 'Ledger') {
  const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${nombre}//Vencimientos//ES`, 'CALSCALE:GREGORIAN'];
  const alarma = (dias, t) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsTexto(t)}`, `TRIGGER:-P${dias}D`, 'END:VALARM'];
  for (const f of filas) {
    for (const [tipo, fecha, titulo] of [['dec', f.declaracion_vence, `Declarar y pagar ${f.periodo}`], ['reg', f.registros_vence, `Registros electrónicos ${f.periodo}: último día sin atraso`]]) {
      if (!fecha) continue;
      const [y, m, d] = fecha.split('-').map(Number);
      const sig = new Date(Date.UTC(y, m - 1, d + 1));
      const fin = `${sig.getUTCFullYear()}${dosD(sig.getUTCMonth() + 1)}${dosD(sig.getUTCDate())}`;
      l.push('BEGIN:VEVENT', `UID:${tipo}-${f.periodo}-${icsFecha(fecha)}@ledger`, 'DTSTAMP:20260101T000000Z', `DTSTART;VALUE=DATE:${icsFecha(fecha)}`, `DTEND;VALUE=DATE:${fin}`,
        `SUMMARY:${icsTexto(`${nombre}: ${titulo}`)}`, ...alarma(5, titulo), ...alarma(2, titulo), ...alarma(0, titulo), 'END:VEVENT');
    }
  }
  l.push('END:VCALENDAR');
  return `${l.join('\r\n')}\r\n`;
}

/* ---------------------------------------------------------------- Libros obligatorios por tramo */

/**
 * Libros mínimos según régimen e ingresos brutos anuales. Fuente: SUNAT Emprender y RS 234-2006/SUNAT (mod. RS 045-2017).
 * El tramo de 500 a 1,700 UIT tiene fuentes discrepantes: se informa el más exigente y se pide validar.
 */
export function librosObligatorios(regimen, ingresosAnuales, reglas) {
  const uit = reglas.uit;
  const [t1, t2] = reglas.rmt.tramos_libros_uit;
  const uits = num(ingresosAnuales) / uit;
  if (regimen === 'NRUS') return { libros: [], nota: 'El Nuevo RUS no lleva libros ni registros contables.', tramo: 'NRUS', validar: false };
  if (regimen === 'RER') return { libros: ['Registro de Compras', 'Registro de Ventas e Ingresos'], nota: 'RER: solo registros de compras y ventas.', tramo: 'RER', validar: false };
  const base = ['Registro de Compras', 'Registro de Ventas e Ingresos'];
  if (uits <= t1) return { libros: [...base, 'Libro Diario de Formato Simplificado'], tramo: `hasta ${t1} UIT`, nota: '', validar: false, uits };
  if (uits <= t2) return { libros: [...base, 'Libro Diario', 'Libro Mayor'], tramo: `más de ${t1} hasta ${t2} UIT`, nota: '', validar: false, uits };
  return {
    libros: [...base, 'Libro Diario', 'Libro Mayor', 'Libro de Inventarios y Balances'],
    tramo: `más de ${t2} UIT`, validar: true, uits,
    nota: 'Para este tramo las fuentes consultadas no coinciden del todo: confirma con tu contador la lista exacta (puede exigirse contabilidad completa).',
  };
}

/** Libros: avisa cuando el ingreso proyectado cruza un tramo (cambia lo que debes llevar). */
export function alertaLibros(regimen, acum, reglas) {
  if (regimen !== 'RMT' && regimen !== 'RG') return null;
  const ahora = librosObligatorios(regimen, acum.ingresos, reglas);
  const proy = librosObligatorios(regimen, acum.proy_ingresos, reglas);
  if (proy.tramo !== ahora.tramo) return { nivel: 'info', codigo: 'libros_tramo', titulo: 'Podrías cambiar de tramo de libros', detalle: `Hoy llevas libros del tramo "${ahora.tramo}"; al ritmo actual pasarías a "${proy.tramo}": ${proy.libros.join(', ')}.` };
  return null;
}

/* ---------------------------------------------------------------- Validador de compras */

/** RUC peruano de 11 dígitos con dígito verificador (módulo 11) y prefijo válido. */
export function rucValido(ruc) {
  const s = String(ruc || '');
  if (!/^\d{11}$/.test(s)) return false;
  if (!['10', '15', '17', '20'].includes(s.slice(0, 2))) return false;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((t, p, i) => t + p * Number(s[i]), 0);
  return (11 - (suma % 11)) % 10 === Number(s[10]);
}

export const TIPOS_DOC = { '01': 'Factura', '03': 'Boleta de venta', '07': 'Nota de crédito', '08': 'Nota de débito', '12': 'Ticket de máquina registradora', '14': 'Recibo de servicios públicos', '00': 'Otro' };
const SIN_CREDITO = new Set(['03', '12', '00']);
const mesesEntre = (a, b) => { const x = parsePeriodo(a); const y = parsePeriodo(b); return (y.anio - x.anio) * 12 + (y.mes - x.mes); };

/**
 * Revisa un comprobante de compra y dice si da derecho a crédito fiscal y qué falta.
 * Devuelve { credito: 'si'|'no'|'revisar', hallazgos:[{nivel,codigo,texto}] }. Es una guía: no reemplaza la revisión del contador.
 */
export function validarCompra(c, reglas) {
  const f = [];
  const add = (nivel, codigo, texto) => f.push({ nivel, codigo, texto });
  const base = num(c.base); const igv = num(c.igv); const total = num(c.total);
  const periodo = String(c.periodo).slice(0, 7);
  const emision = String(c.fecha_emision || '').slice(0, 7);
  let sinCredito = false;

  if (!rucValido(c.ruc_proveedor)) add('alto', 'ruc_invalido', 'El RUC del proveedor no es válido (dígito verificador o prefijo). Verifica el comprobante: sin RUC válido no hay crédito fiscal.');
  if (SIN_CREDITO.has(c.tipo_doc)) { sinCredito = true; add('alto', 'sin_credito', `${TIPOS_DOC[c.tipo_doc] || 'Este documento'} no otorga derecho a crédito fiscal del IGV. Pide factura con tu RUC.`); }
  if (c.tipo_doc === '01' || c.tipo_doc === '08') {
    const esperado = r2(base * reglas.tasa_igv);
    if (Math.abs(esperado - igv) > 0.1 + base * 0.0005) add('aviso', 'igv_distinto', `El IGV (${igv}) no coincide con ${Math.round(reglas.tasa_igv * 100)}% de la base (${esperado}). Revisa el comprobante.`);
  }
  if (Math.abs(r2(base + igv) - total) > 0.1 && total > 0) add('aviso', 'total_distinto', `Base + IGV (${r2(base + igv)}) no coincide con el total (${total}); puede haber otros conceptos no gravados.`);
  if (/^\d{4}-\d{2}$/.test(emision) && /^\d{4}-\d{2}$/.test(periodo)) {
    const d = mesesEntre(emision, periodo);
    if (d < 0) add('alto', 'fecha_posterior', 'El comprobante tiene fecha de emisión posterior al periodo en que lo registras.');
    else if (d > (reglas.credito_fiscal_meses ?? 12)) { sinCredito = true; add('alto', 'fuera_de_plazo', `Pasaron más de ${reglas.credito_fiscal_meses ?? 12} meses desde su emisión: ya no puedes usar el crédito fiscal (art. 2 Ley 29215).`); }
  }
  if (c.relacionado_giro === false) { sinCredito = true; add('alto', 'fuera_de_giro', 'No está relacionado con tu giro del negocio: el IGV no es crédito fiscal ni el gasto es deducible.'); }
  else if (c.relacionado_giro == null || c.relacionado_giro === '') add('info', 'giro_pendiente', 'Indica si la compra está relacionada con tu giro (principio de causalidad).');
  const lim = reglas.bancarizacion_soles || 2000;
  if (total >= lim) {
    if (c.medio_pago === 'efectivo') { sinCredito = true; add('alto', 'bancarizacion', `Compras desde S/ ${lim} deben pagarse con medios de pago bancarios (Ley 28194): pagadas en efectivo pierden crédito fiscal y gasto.`); }
    else if (!c.medio_pago) add('aviso', 'medio_pendiente', `Total desde S/ ${lim}: indica cómo se pagó (bancarizado o efectivo).`);
  }
  const lDet = reglas.detraccion_minimo_soles || 700;
  if (c.sujeto_detraccion && total > lDet && !c.detraccion_depositada) add('alto', 'detraccion_pendiente', `Operación sujeta a detracción (más de S/ ${lDet}) sin depósito registrado: el crédito fiscal se puede perder si no depositas en el plazo. Verifica el porcentaje que aplica a tu operación en SUNAT.`);
  else if (c.sujeto_detraccion && total <= lDet) add('info', 'detraccion_bajo_minimo', `El total no supera S/ ${lDet}: normalmente no aplica detracción.`);

  const alto = f.some((x) => x.nivel === 'alto');
  const credito = sinCredito ? 'no' : alto || f.some((x) => x.nivel === 'aviso') || f.some((x) => x.codigo === 'giro_pendiente') ? 'revisar' : 'si';
  return { credito, hallazgos: f };
}

/** Resumen de un conjunto de compras: IGV que sí se puede usar, el que se debe revisar y el que se pierde. */
export function resumenCompras(compras, reglas) {
  const filas = compras.map((c) => ({ compra: c, ...validarCompra(c, reglas) }));
  const suma = (k) => r2(filas.filter((x) => x.credito === k).reduce((t, x) => t + num(x.compra.igv), 0));
  const base = (k) => r2(filas.filter((x) => x.credito === k).reduce((t, x) => t + num(x.compra.base), 0));
  return { filas, igv_credito: suma('si'), igv_revisar: suma('revisar'), igv_perdido: suma('no'), base_total: r2(filas.reduce((t, x) => t + num(x.compra.base), 0)), base_credito: base('si'), igv_total: r2(filas.reduce((t, x) => t + num(x.compra.igv), 0)) };
}

/* ---------------------------------------------------------------- Importar archivos del SIRE */

const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const ALIAS = {
  fecha: ['fechaemision', 'fechadeemision', 'femision', 'fechaemisioncp', 'fecha'],
  tipo: ['tipo', 'tipocp', 'tipodoc', 'tipocpdoc', 'tipodecomprobante', 'tipodocumento', 'tipocomprobante'],
  serie: ['serie', 'seriedelcdp', 'seriecdp', 'seriecp'],
  numero: ['nrocp', 'numerocp', 'nrocpdoc', 'numero', 'nrocpinicial', 'numerodelcdp', 'nrocdp', 'nrocpodocnroinicialrango'],
  ruc: ['nrodoc', 'rucproveedor', 'ruc', 'nrodocproveedor', 'nrodocidentidad', 'numerodedocumento', 'nrodocumentodeidentidad', 'nrodocidentidadproveedor'],
  base: ['base', 'bigravadodg', 'bigravado', 'baseimponible', 'bigravada', 'bidg', 'baseimponibledg', 'bigravadodgdestinadoagravadas'],
  igv: ['igvipmdg', 'igv', 'igvipm', 'igvdg', 'igvipmdgdestinadoagravadas'],
  total: ['totalcp', 'total', 'importetotal', 'totalcdp', 'importetotaldelcp'],
};

function detectarSeparador(linea) {
  const cuentas = [['|', (linea.match(/\|/g) || []).length], ['\t', (linea.match(/\t/g) || []).length], [';', (linea.match(/;/g) || []).length], [',', (linea.match(/,/g) || []).length]];
  return cuentas.sort((a, b) => b[1] - a[1])[0][0];
}
function partir(linea, sep) {
  const out = []; let cur = ''; let q = false;
  for (let i = 0; i < linea.length; i++) {
    const ch = linea[i];
    if (ch === '"') { if (q && linea[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (ch === sep && !q) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim());
}
function aISOFecha(t) {
  const s = String(t || '').trim();
  let m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(s);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}
const aNum = (t) => { const n = Number(String(t || '0').replace(/\s/g, '').replace(/,/g, '')); return Number.isFinite(n) ? n : NaN; };

/**
 * Lee la propuesta/archivo del SIRE (texto delimitado) o un CSV equivalente. Reconoce las columnas por nombre, sin importar el orden.
 * tipo: 'compras' | 'ventas'. Devuelve { filas, errores, columnasFaltantes }. Las notas de crédito (07) restan.
 */
export function parsearSire(texto, tipo = 'compras') {
  const lineas = String(texto || '').replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (lineas.length < 2) return { filas: [], errores: ['El archivo no tiene filas de datos.'], columnasFaltantes: [] };
  const sep = detectarSeparador(lineas[0]);
  const cab = partir(lineas[0], sep).map(norm);
  const idx = {};
  for (const [k, alias] of Object.entries(ALIAS)) {
    let i = cab.findIndex((c) => alias.includes(c));
    if (i < 0) i = cab.findIndex((c) => alias.some((a) => a.length >= 6 && c.startsWith(a)));
    idx[k] = i;
  }
  const req = tipo === 'compras' ? ['fecha', 'tipo', 'serie', 'numero', 'ruc', 'base', 'igv'] : ['fecha', 'tipo', 'base', 'igv'];
  const faltan = req.filter((k) => idx[k] < 0);
  if (faltan.length) return { filas: [], errores: [], columnasFaltantes: faltan };
  const filas = []; const errores = [];
  for (let n = 1; n < lineas.length; n++) {
    const c = partir(lineas[n], sep);
    const fecha = aISOFecha(c[idx.fecha]);
    const t = String(c[idx.tipo] || '').padStart(2, '0');
    const signo = t === '07' ? -1 : 1;
    const base = aNum(c[idx.base]) * signo; const igv = aNum(c[idx.igv]) * signo;
    const total = idx.total >= 0 ? aNum(c[idx.total]) * signo : r2(base + igv);
    if (!fecha || Number.isNaN(base) || Number.isNaN(igv) || Number.isNaN(total)) { errores.push(`Fila ${n + 1}: fecha o importes no válidos.`); continue; }
    const fila = { periodo: `${fecha.slice(0, 7)}-01`, fecha_emision: fecha, tipo_doc: t, base: r2(base), igv: r2(igv), total: r2(total) };
    if (tipo === 'compras') {
      fila.serie = String(c[idx.serie] || '').slice(0, 6); fila.numero = String(c[idx.numero] || '').replace(/^0+(?=\d)/, '').slice(0, 12); fila.ruc_proveedor = String(c[idx.ruc] || '');
      if (!fila.serie || !fila.numero || !/^\d{11}$/.test(fila.ruc_proveedor)) { errores.push(`Fila ${n + 1}: falta serie, número o RUC de 11 dígitos.`); continue; }
      if (!TIPOS_DOC[t]) fila.tipo_doc = '00';
    }
    filas.push(fila);
  }
  return { filas, errores, columnasFaltantes: [] };
}

/** Totales mensuales de ventas del SIRE: { 'YYYY-MM': { ingresos, igv_ventas } }. */
export function totalesVentasSire(filas) {
  const m = {};
  for (const f of filas) {
    const p = f.periodo.slice(0, 7);
    m[p] = m[p] || { ingresos: 0, igv_ventas: 0 };
    m[p].ingresos = r2(m[p].ingresos + f.base); m[p].igv_ventas = r2(m[p].igv_ventas + f.igv);
  }
  return m;
}

/* ---------------------------------------------------------------- Inconsistencias */

/** Cruza registros, obligaciones y detalle de compras y devuelve hallazgos [{nivel,codigo,titulo,detalle,periodo}]. */
export function detectarInconsistencias({ perfil, registros, comprasDetalle = [], obligaciones = {}, calculos = [], reglas, hoy }) {
  const out = [];
  const add = (nivel, codigo, titulo, detalle, periodo = null) => out.push({ nivel, codigo, titulo, detalle, periodo });
  const regs = [...registros].sort((a, b) => a.periodo.localeCompare(b.periodo));
  const porPeriodo = Object.fromEntries(regs.map((r) => [r.periodo, r]));
  const hoyP = periodoDe(hoy.getFullYear(), hoy.getMonth() + 1);

  if (regs.length > 1) {
    const a = parsePeriodo(regs[0].periodo); const b = parsePeriodo(regs[regs.length - 1].periodo);
    for (let k = a.anio * 12 + a.mes - 1; k < b.anio * 12 + b.mes - 1; k++) {
      const p = periodoDe(Math.floor(k / 12), (k % 12) + 1);
      if (!porPeriodo[p]) add('aviso', 'mes_hueco', `Falta registrar ${p}`, 'Hay meses registrados antes y después. Si no hubo operaciones, regístralo en cero o márcalo "sin movimiento".', p);
    }
  }
  let consec = 0;
  for (const r of regs) {
    const p = r.periodo; const ob = obligaciones[p] || {};
    if (ob.declaracion === 'sin_movimiento' && (num(r.ingresos) > 0 || num(r.compras) > 0)) add('alto', 'sin_mov_con_datos', `${p}: "sin movimiento" pero tiene ingresos o compras`, 'Si hubo operaciones no corresponde declarar en cero.', p);
    if (r.igv_ventas != null && r.igv_ventas !== '' && num(r.ingresos) > 0) {
      const esp = num(r.ingresos) * reglas.tasa_igv;
      if (Math.abs(num(r.igv_ventas) - esp) > Math.max(1, esp * 0.02)) add('info', 'igv_ventas_atipico', `${p}: el IGV de ventas no es ${Math.round(reglas.tasa_igv * 100)}% de los ingresos`, `Declaraste ${num(r.igv_ventas)} y 18% sería ${r2(esp)}. Es normal si tienes ventas exoneradas o inafectas; si no, revisa.`, p);
    }
    if (num(r.compras) > num(r.ingresos) && num(r.ingresos) > 0) consec++; else consec = 0;
    if (consec === 3) add('info', 'compras_mayores', `${p}: tres meses seguidos con compras mayores a las ventas`, 'SUNAT cruza compras con ventas. Si es por stock o inversión, conserva el sustento.', p);
    if (num(r.retenciones_igv) + num(r.percepciones_igv) > 0) {
      const c = calculos.find((x) => x.periodo === p);
      if (c && c.igv && c.igv.saldo_favor > 0 && c.igv.retenciones + c.igv.percepciones > 0) add('info', 'saldo_por_ret_perc', `${p}: tus retenciones/percepciones generan saldo a favor`, 'Se arrastra al mes siguiente. Guarda las constancias de retención y percepción.', p);
    }
  }
  // IGV de compras declarado vs. suma del detalle
  const porP = {};
  for (const c of comprasDetalle) { const p = String(c.periodo).slice(0, 7); porP[p] = porP[p] || { igv: 0, n: 0 }; porP[p].igv = r2(porP[p].igv + num(c.igv)); porP[p].n++; }
  for (const [p, d] of Object.entries(porP)) {
    const r = porPeriodo[p];
    if (r && r.igv_compras != null && r.igv_compras !== '' && Math.abs(num(r.igv_compras) - d.igv) > 1) add('aviso', 'detalle_vs_registro', `${p}: el detalle de compras (${d.igv}) no cuadra con el IGV de compras registrado (${num(r.igv_compras)})`, `${d.n} comprobantes cargados. Falta cargar comprobantes o el total está mal.`, p);
  }
  // Declarado/pagado
  for (const [p, o] of Object.entries(obligaciones)) {
    if (o.declaracion === 'presentada' && !o.pagado && p < hoyP) {
      const c = calculos.find((x) => x.periodo === p);
      if (c && c.total > 0) add('alto', 'declarado_sin_pago', `${p}: declarado pero sin pago registrado`, `El cálculo da S/ ${c.total}. Una declaración sin pago genera deuda con intereses.`, p);
    }
  }
  const orden = { critico: 0, alto: 1, aviso: 2, info: 3 };
  return out.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
}

/* ---------------------------------------------------------------- Resumen mensual exportable */

/** Resumen de un mes listo para imprimir (PDF) o exportar (CSV/Excel). */
export function resumenMensual({ perfil, periodo, registro, calculo, obligacion, compras, reglas }) {
  const reg = registro || {};
  const filas = [
    ['Periodo', periodo], ['Contribuyente', perfil.nombre], ['RUC', perfil.ruc || ''], ['Régimen', perfil.regimen_actual || ''],
    ['Ingresos', num(reg.ingresos)], ['Compras', num(reg.compras)],
    ['IGV ventas', calculo && calculo.igv ? calculo.igv.ventas : ''], ['IGV compras', calculo && calculo.igv ? calculo.igv.compras : ''],
    ['Saldo a favor anterior', calculo && calculo.igv ? calculo.igv.saldo_previo : ''], ['Retenciones de IGV', num(reg.retenciones_igv)], ['Percepciones de IGV', num(reg.percepciones_igv)],
  ];
  for (const c of (calculo ? calculo.conceptos : [])) filas.push([c.texto, c.monto]);
  filas.push(['TOTAL A PAGAR (estimado)', calculo ? calculo.total : '']);
  filas.push(['Estado de la declaración', obligacion ? obligacion.declaracion : 'pendiente'], ['Pagado', obligacion && obligacion.pagado ? 'Sí' : 'No']);
  if (compras && compras.length) { const rc = resumenCompras(compras, reglas); filas.push(['Compras: IGV usable', rc.igv_credito], ['Compras: IGV a revisar', rc.igv_revisar], ['Compras: IGV sin derecho', rc.igv_perdido]); }
  return { filas, advertencias: calculo ? calculo.advertencias : [] };
}

/** CSV compatible con Excel (BOM + separador ";"). Neutraliza celdas de texto que empiezan como fórmula. */
export function aCSV(filas, sep = ';') {
  const celda = (v) => {
    let s = v == null ? '' : String(v);
    if (typeof v === 'string' && /^[=+@\t\r-]/.test(s)) s = `'${s}`;
    return /["\n\r]/.test(s) || s.includes(sep) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return `﻿${filas.map((f) => f.map(celda).join(sep)).join('\r\n')}\r\n`;
}
