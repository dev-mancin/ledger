/** Columna del cronograma según el último dígito del RUC. 0,1 tienen fecha propia; luego se agrupan de dos en dos. */
export function columnaPorRuc(ruc, buenContribuyente) {
  if (buenContribuyente) return 6;
  const d = Number(String(ruc || '').slice(-1));
  if (!Number.isInteger(d)) throw new Error('RUC inválido');
  if (d === 0) return 0;
  if (d === 1) return 1;
  return 2 + Math.floor((d - 2) / 2);
}

export function vencimientos(ruc, buenContribuyente, cronograma) {
  const col = columnaPorRuc(ruc, buenContribuyente);
  return Object.entries(cronograma.periodos)
    .map(([periodo, fechas]) => ({ periodo, vence: fechas[col] }))
    .sort((a, b) => a.periodo.localeCompare(b.periodo));
}

const aUTC = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

export const diasHasta = (fechaISO, hoyISO) => Math.round((aUTC(fechaISO) - aUTC(hoyISO)) / 86400000);

export function proximos(lista, hoyISO, cantidad = 3) {
  return lista.filter((v) => v.vence >= hoyISO).slice(0, cantidad);
}

/** Fecha local en formato AAAA-MM-DD (sin desfase por zona horaria). */
export function aISO(fecha) {
  const p = (n) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${p(fecha.getMonth() + 1)}-${p(fecha.getDate())}`;
}
