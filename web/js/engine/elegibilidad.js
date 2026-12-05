import { num } from './util.js';

const FUENTE = {
  NRUS: 'Portal SUNAT Emprender – Nuevo RUS; DL 937',
  RER: 'Portal SUNAT Emprender – RER; arts. 117-124 TUO LIR',
  RMT: 'Portal SUNAT Emprender – RMT; DL 1269',
};

/**
 * Evalúa a qué regímenes de 3ª categoría puede acogerse el contribuyente.
 * Devuelve { NRUS, RER, RMT, RG }, cada uno con { elegible, motivos[] }.
 * motivo: { nivel: 'bloquea' | 'advierte', texto, fuente }
 */
export function evaluarRegimenes(perfil, acum, reglas) {
  const uit = reglas.uit;
  const flags = new Set(perfil.actividades || []);
  const excluyentes = (reg) =>
    reglas.actividades.filter((a) => a.excluye.includes(reg) && flags.has(a.id));

  const res = {};
  const nuevo = () => ({ elegible: true, motivos: [] });
  const bloquea = (r, texto, fuente) => {
    r.elegible = false;
    r.motivos.push({ nivel: 'bloquea', texto, fuente });
  };
  const advierte = (r, texto, fuente) => r.motivos.push({ nivel: 'advierte', texto, fuente });
  const ing = num(acum.ingresos);
  const comp = num(acum.compras);

  // ---- NRUS
  {
    const r = nuevo();
    const n = reglas.nrus;
    if (perfil.tipo_persona !== 'natural') bloquea(r, 'El NRUS solo admite personas naturales y sucesiones indivisas.', FUENTE.NRUS);
    if (perfil.emite_facturas) bloquea(r, 'En el NRUS solo se pueden emitir boletas de venta y tickets, no facturas.', FUENTE.NRUS);
    for (const a of excluyentes('NRUS')) bloquea(r, `Actividad no comprendida en el NRUS: ${a.label}.`, FUENTE.NRUS);
    if (num(perfil.establecimientos) > n.establecimientos_max) bloquea(r, 'El NRUS exige realizar la actividad en una sola unidad de explotación.', FUENTE.NRUS);
    if (num(perfil.activos_fijos) > n.activos_fijos_max) bloquea(r, `Los activos fijos (sin predios ni vehículos) superan S/ ${n.activos_fijos_max.toLocaleString('es-PE')}.`, FUENTE.NRUS);
    if (ing > n.limite_anual_ingresos) bloquea(r, `Los ingresos del año superan S/ ${n.limite_anual_ingresos.toLocaleString('es-PE')}.`, FUENTE.NRUS);
    if (comp > n.limite_anual_compras) bloquea(r, `Las compras del año superan S/ ${n.limite_anual_compras.toLocaleString('es-PE')}.`, FUENTE.NRUS);
    const tope = n.categorias[n.categorias.length - 1].hasta;
    if (acum.max_mensual_ingresos > tope || acum.max_mensual_compras > tope) bloquea(r, `En algún mes los ingresos o compras superaron S/ ${tope.toLocaleString('es-PE')}.`, FUENTE.NRUS);
    if (acum.proy_ingresos > n.limite_anual_ingresos && ing <= n.limite_anual_ingresos) advierte(r, 'La proyección anual de ingresos supera el límite del NRUS.', 'Proyección (estimación)');
    res.NRUS = r;
  }

  // ---- RER
  {
    const r = nuevo();
    const n = reglas.rer;
    for (const a of excluyentes('RER')) bloquea(r, `Actividad no comprendida en el RER: ${a.label}.`, FUENTE.RER);
    if (ing > n.limite_anual_ingresos) bloquea(r, `Los ingresos netos del año superan S/ ${n.limite_anual_ingresos.toLocaleString('es-PE')}.`, FUENTE.RER);
    if (comp > n.limite_anual_compras) bloquea(r, `Las compras del año superan S/ ${n.limite_anual_compras.toLocaleString('es-PE')}.`, FUENTE.RER);
    if (num(perfil.activos_fijos) > n.activos_fijos_max) bloquea(r, `Los activos fijos (sin predios ni vehículos) superan S/ ${n.activos_fijos_max.toLocaleString('es-PE')}.`, FUENTE.RER);
    if (num(perfil.trabajadores_turno) > n.trabajadores_por_turno_max) bloquea(r, `Hay más de ${n.trabajadores_por_turno_max} personas por turno de trabajo.`, FUENTE.RER);
    if (acum.proy_ingresos > n.limite_anual_ingresos && ing <= n.limite_anual_ingresos) advierte(r, 'La proyección anual de ingresos supera el límite del RER.', 'Proyección (estimación)');
    res.RER = r;
  }

  // ---- RMT
  {
    const r = nuevo();
    const n = reglas.rmt;
    const tope = n.limite_uit * uit;
    const ingresosConjuntos = ing + (perfil.vinculadas ? num(perfil.ingresos_vinculadas) : 0);
    if (perfil.sucursal_extranjera) bloquea(r, 'Las sucursales o establecimientos permanentes de empresas del exterior no pueden estar en el RMT.', FUENTE.RMT);
    if (perfil.ley_especial) bloquea(r, 'Los sujetos de leyes especiales (Amazonía, agrario, zonas altoandinas, Zona Franca de Tacna) están excluidos del RMT.', FUENTE.RMT);
    if (ingresosConjuntos > tope) bloquea(r, `Los ingresos netos${perfil.vinculadas ? ' (sumando empresas vinculadas)' : ''} superan ${n.limite_uit.toLocaleString('es-PE')} UIT (S/ ${tope.toLocaleString('es-PE')}).`, FUENTE.RMT);
    if (acum.proy_ingresos > tope && ingresosConjuntos <= tope) advierte(r, 'La proyección anual de ingresos supera el límite del RMT.', 'Proyección (estimación)');
    res.RMT = r;
  }

  // ---- RG: sin límites
  res.RG = { elegible: true, motivos: [] };
  return res;
}

/** ¿Tiene 3ª categoría? Si mezcla 4ª con actividad empresarial, todo es 3ª (SUNAT Personas – cuarta categoría). */
export function tieneTerceraCategoria(perfil) {
  return (perfil.rentas || []).includes('3');
}
