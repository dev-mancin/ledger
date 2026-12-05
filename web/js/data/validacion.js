// Validación de reglas y cronogramas que llegan de la base de datos antes de usarlos.
// Si algo no cuadra, la app descarta el contenido remoto y usa los archivos incluidos en el sitio.
const esNum = (v) => typeof v === 'number' && Number.isFinite(v);
const esTasa = (v) => esNum(v) && v >= 0 && v <= 1;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Devuelve la lista de problemas (vacía = válido). */
export function validarReglas(r) {
  const e = [];
  const req = (c, msg) => { if (!c) e.push(msg); };
  if (!r || typeof r !== 'object') return ['No es un objeto JSON.'];
  req(esNum(r.uit) && r.uit > 0 && r.uit < 100000, 'uit inválida');
  req(esTasa(r.tasa_igv) && r.tasa_igv > 0, 'tasa_igv inválida');
  const n = r.nrus;
  req(n && Array.isArray(n.categorias) && n.categorias.length > 0 && n.categorias.every((c) => esNum(c.hasta) && c.hasta > 0 && esNum(c.cuota) && c.cuota >= 0), 'nrus.categorias inválidas');
  req(n && esNum(n.limite_anual_ingresos) && esNum(n.limite_anual_compras) && esNum(n.activos_fijos_max), 'nrus: límites inválidos');
  const rer = r.rer;
  req(rer && esNum(rer.limite_anual_ingresos) && esNum(rer.limite_anual_compras) && esNum(rer.activos_fijos_max) && esNum(rer.trabajadores_por_turno_max) && esTasa(rer.tasa_renta), 'rer inválido');
  const m = r.rmt;
  req(m && esNum(m.limite_uit) && esNum(m.tramo_pago_cuenta_uit) && esTasa(m.tasa_pago_cuenta_bajo) && esTasa(m.tasa_pago_cuenta_minima_alto), 'rmt inválido');
  req(m && Array.isArray(m.tramos_libros_uit) && m.tramos_libros_uit.length >= 2 && m.tramos_libros_uit.every(esNum), 'rmt.tramos_libros_uit inválido');
  req(m && Array.isArray(m.escala) && m.escala.length > 0 && m.escala.every((t) => esTasa(t.tasa) && (t.hasta_uit === null || esNum(t.hasta_uit))), 'rmt.escala inválida');
  req(r.rg && esTasa(r.rg.tasa_renta) && esTasa(r.rg.pago_cuenta_minimo), 'rg inválido');
  const t = r.trabajo;
  req(t && Array.isArray(t.escala) && t.escala.length > 0 && t.escala.every((x) => esTasa(x.tasa) && (x.hasta_uit === null || esNum(x.hasta_uit))), 'trabajo.escala inválida');
  req(t && esNum(t.deduccion_fija_uit) && esNum(t.deduccion_20pct_4ta_tope_uit) && esNum(t.deduccion_adicional_tope_uit) && t.suspension && esNum(t.suspension.mensual) && esNum(t.suspension.anual), 'trabajo: parámetros inválidos');
  req(r.primera_categoria && esTasa(r.primera_categoria.tasa_efectiva_sobre_renta_bruta), 'primera_categoria inválida');
  if (r.segunda_categoria) req(esTasa(r.segunda_categoria.deduccion) && esTasa(r.segunda_categoria.tasa_renta_neta) && esTasa(r.segunda_categoria.tasa_dividendos), 'segunda_categoria inválida');
  return e;
}

/** Cronograma mensual: 12 periodos con 7 fechas ISO válidas y crecientes dentro de cada fila. */
export function validarCronograma(c) {
  const e = [];
  if (!c || typeof c !== 'object' || !c.periodos || typeof c.periodos !== 'object') return ['Falta "periodos".'];
  if (!Array.isArray(c.columnas) || c.columnas.length !== 7) e.push('"columnas" debe tener 7 elementos');
  const claves = Object.keys(c.periodos);
  if (claves.length !== 12) e.push(`Se esperaban 12 periodos y hay ${claves.length}`);
  for (const [p, fechas] of Object.entries(c.periodos)) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(p)) { e.push(`Periodo inválido: ${p}`); continue; }
    if (!Array.isArray(fechas) || fechas.length !== 7) { e.push(`${p}: se esperaban 7 fechas`); continue; }
    for (const f of fechas) {
      const d = new Date(`${f}T00:00:00Z`);
      if (!ISO.test(f) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== f) e.push(`${p}: fecha inválida ${f}`);
    }
    const [y, m] = p.split('-').map(Number);
    if (fechas.every((f) => ISO.test(f)) && fechas.some((f) => f <= `${y}-${String(m).padStart(2, '0')}-31`)) e.push(`${p}: hay fechas anteriores al fin del periodo`);
  }
  return e;
}

/** Elige, por año, la última versión de reglas válida y los cronogramas válidos. Devuelve { reglas: Map, cronogramas: Map, descartados: [] }. */
export function elegirRemotos(versiones, cronogramas) {
  const reglas = new Map(); const cron = new Map(); const descartados = [];
  for (const v of [...(versiones || [])].sort((a, b) => String(a.vigente_desde).localeCompare(String(b.vigente_desde)))) {
    const problemas = validarReglas(v.contenido);
    if (problemas.length) { descartados.push(`reglas ${v.version}: ${problemas[0]}`); continue; }
    reglas.set(Number(String(v.vigente_desde).slice(0, 4)), { ...v.contenido, version: v.version, estado_publicacion: v.estado });
  }
  for (const c of cronogramas || []) {
    const problemas = validarCronograma(c.contenido);
    if (problemas.length) { descartados.push(`cronograma ${c.anio}: ${problemas[0]}`); continue; }
    cron.set(Number(c.anio), { ...c.contenido, fuente: c.contenido.fuente || c.fuente });
  }
  return { reglas, cronogramas: cron, descartados };
}
