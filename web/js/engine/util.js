// Utilidades puras del motor tributario. Sin dependencias ni acceso al DOM.

export const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** "2026-03" -> { anio: 2026, mes: 3 } */
export function parsePeriodo(p) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(p || ''));
  if (!m) throw new Error(`Periodo inválido: ${p}`);
  return { anio: Number(m[1]), mes: Number(m[2]) };
}

export const periodoDe = (anio, mes) => `${anio}-${String(mes).padStart(2, '0')}`;

/** Aplica una escala progresiva acumulativa. tramos: [{hasta_uit, tasa}] (hasta_uit null = sin tope). */
export function aplicarEscala(renta, tramos, uit) {
  let restante = Math.max(0, num(renta));
  let previo = 0;
  let impuesto = 0;
  for (const t of tramos) {
    if (restante <= 0) break;
    const techo = t.hasta_uit == null ? Infinity : t.hasta_uit * uit;
    const ancho = techo - previo;
    const parte = Math.min(restante, ancho);
    impuesto += parte * t.tasa;
    restante -= parte;
    previo = techo;
  }
  return r2(impuesto);
}

/** Suma segura de un campo en una lista de objetos. */
export const sumar = (lista, campo) => r2(lista.reduce((s, x) => s + num(x[campo]), 0));

export const NOMBRES_REGIMEN = {
  NRUS: 'Nuevo RUS',
  RER: 'Régimen Especial de Renta',
  RMT: 'Régimen MYPE Tributario',
  RG: 'Régimen General',
};
