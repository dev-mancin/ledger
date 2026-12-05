// Plantilla y lectura de la tabla de registros mensuales (Excel .xlsx y CSV), con títulos legibles.
import { crearXlsx, ESTILO } from './xlsx.js';

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const AYUDA = {
  ingresos: ['Total de ventas del mes sin IGV (facturas, boletas y otros comprobantes emitidos).', 12500],
  compras: ['Total de compras del mes sin IGV, con comprobante.', 7200],
  igv_ventas: ['IGV de tus ventas. Déjalo vacío para que Ledger lo estime al 18%.', 2250],
  igv_compras: ['IGV de tus compras con derecho a crédito fiscal. Vacío = estimado al 18%.', 1296],
  gastos: ['Gastos deducibles del mes que no son compras de mercadería (alquiler del local, servicios, etc.).', 800],
  ingresos_4ta: ['Honorarios del mes por trabajo independiente (recibos por honorarios).', 3500],
  retenciones_4ta: ['Retenciones que te hicieron en tus recibos por honorarios.', 280],
  ingresos_5ta: ['Sueldo bruto del mes (planilla o CAS).', 2800],
  alquileres_1ra: ['Alquileres cobrados en el mes por inmuebles.', 1500],
  intereses: ['Intereses ganados en el mes (2ª categoría).', 120],
  regalias: ['Regalías cobradas en el mes (2ª categoría).', 0],
  dividendos: ['Dividendos recibidos en el mes (2ª categoría).', 0],
  alquiler_muebles: ['Alquiler de bienes muebles cobrado en el mes (2ª categoría).', 0],
  ganancia_capital: ['Ganancia por venta de inmuebles o valores en el mes (2ª categoría).', 0],
  retenciones_2da: ['Retenciones que te hicieron por rentas de 2ª categoría.', 0],
  retenciones_igv: ['IGV que te retuvieron tus clientes (agentes de retención).', 300],
  percepciones_igv: ['IGV que te percibieron en tus compras.', 150],
  detracciones_depositadas: ['Detracciones depositadas a tu cuenta del Banco de la Nación.', 900],
  detracciones_usadas: ['Detracciones que usaste para pagar tributos.', 400],
};

const COL_MES = 'Mes (AAAA-MM)';
const mesesDe = (ej) => Array.from({ length: 12 }, (_, i) => `${ej}-${String(i + 1).padStart(2, '0')}`);

function hojaRegistros(cols, NOMBRE, filasDatos, ejercicio) {
  const cab = [{ v: COL_MES, e: ESTILO.encabezado }, ...cols.map((c) => ({ v: NOMBRE[c], e: ESTILO.encabezado }))];
  const datos = filasDatos.map((f) => [{ v: f.periodo, e: ESTILO.mes }, ...cols.map((c) => ({ v: f[c] == null ? null : Number(f[c]), e: ESTILO.dinero }))]);
  return { nombre: 'Registros', anchos: [16, ...cols.map(() => 19)], altos: [54], congelar: 1, filas: [cab, ...datos], _ej: ejercicio };
}

/** Plantilla .xlsx: una hoja "Registros" con los 12 meses y solo las columnas que aplican, y una hoja "Instrucciones". */
export function crearPlantillaXlsx({ cols, NOMBRE, ejercicio }) {
  const hoja = hojaRegistros(cols, NOMBRE, mesesDe(ejercicio).map((periodo) => ({ periodo })), ejercicio);
  const t = (v, e = ESTILO.parrafo) => ({ v, e });
  const pasos = [
    [t('Cómo usar esta plantilla', ESTILO.titulo)], [],
    [t('1. Ve a la hoja «Registros». Hay una fila por mes del ejercicio ' + ejercicio + '.')],
    [t('2. Escribe solo números, sin el símbolo S/ ni espacios. Ejemplo: 12500.50. Los montos van sin IGV, salvo las columnas de IGV.')],
    [t('3. Si un mes no tuvo movimiento, deja la fila vacía: Ledger la ignora y no borra lo que ya tengas guardado.')],
    [t('4. No cambies los títulos de la fila 1 ni el orden de las columnas. La primera columna es el mes en formato AAAA-MM (2026-05).')],
    [t('5. Guarda el archivo y súbelo en Ledger → Registros → «Importar desde archivo». Si ya existe un mes, se reemplaza.')],
    [t('Ledger nunca te pide tu Clave SOL. Los totales los sacas de tus reportes SIRE o de tu sistema de facturación.', ESTILO.nota)], [],
    [t('Qué va en cada columna', ESTILO.titulo)],
    [t('Columna', ESTILO.encabezado), t('Qué escribir', ESTILO.encabezado), t('Ejemplo', ESTILO.encabezado)],
    [t(COL_MES, ESTILO.texto), t('Año y mes del registro, con guion. Ya viene escrito en la plantilla.', ESTILO.texto), t('2026-05', ESTILO.texto)],
    ...cols.map((c) => [t(NOMBRE[c], ESTILO.texto), t(AYUDA[c][0], ESTILO.texto), { v: AYUDA[c][1], e: ESTILO.dinero }]),
  ];
  return crearXlsx([hoja, { nombre: 'Instrucciones', anchos: [38, 78, 16], sinCuadricula: true, filas: pasos }]);
}

/** Exporta los registros guardados con el mismo formato de la plantilla (se puede volver a importar). */
export function exportarRegistrosXlsx({ cols, NOMBRE, registros, ejercicio }) {
  return crearXlsx([hojaRegistros(cols, NOMBRE, registros, ejercicio)]);
}

/** Lee texto CSV (comas o punto y coma, con comillas) y devuelve una matriz de textos. */
export function matrizDesdeCSV(texto) {
  const t = texto.charCodeAt(0) === 0xfeff ? texto.slice(1) : texto;
  const primera = t.split('\n', 1)[0];
  const sep = primera.includes(';') ? ';' : ',';
  const filas = []; let fila = []; let campo = ''; let comillas = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (comillas) {
      if (ch === '"') { if (t[i + 1] === '"') { campo += '"'; i++; } else comillas = false; } else campo += ch;
    } else if (ch === '"') comillas = true;
    else if (ch === sep) { fila.push(campo); campo = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; fila.push(campo); filas.push(fila); fila = []; campo = ''; }
    else campo += ch;
  }
  if (campo !== '' || fila.length) { fila.push(campo); filas.push(fila); }
  return filas;
}

const vacio = (v) => v === null || v === undefined || String(v).trim() === '';

function periodoDe(v) {
  if (typeof v === 'number' && v > 20000 && v < 80000) { // fecha en número de serie de Excel
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  }
  const s = String(v).trim();
  let m = /^(\d{4})[-/](\d{1,2})$/.exec(s);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}`;
  m = /^(\d{1,2})[-/](\d{4})$/.exec(s);
  if (m) return `${m[2]}-${m[1].padStart(2, '0')}`;
  return s;
}

function numeroDe(v, fila, titulo) {
  if (typeof v === 'number') { if (v < 0 || v >= 1e11) throw new Error(`Fila ${fila}: valor fuera de rango en «${titulo}».`); return v; }
  let s = String(v).replace(/\s/g, '').replace(/^S\/\.?/i, '');
  if (s.includes(',') && s.includes('.')) s = s.replace(/,/g, ''); else s = s.replace(/,/g, '.');
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0 || n >= 1e11) throw new Error(`Fila ${fila}: «${titulo}» debe ser un número positivo (recibí «${v}»).`);
  return n;
}

/** Convierte una tabla (matriz) en registros. Entiende los títulos legibles de la plantilla y los nombres técnicos. */
export function filasDesdeMatriz(matriz, cols, NOMBRE, maxFilas = 600) {
  const alias = new Map([['periodo', 'periodo'], ['mes', 'periodo'], ['mes aaaa mm', 'periodo']]);
  for (const c of cols) { alias.set(norm(NOMBRE[c]), c); alias.set(norm(c), c); }
  const encIdx = matriz.findIndex((f) => f.some((x) => alias.get(norm(x)) === 'periodo'));
  if (encIdx < 0) throw new Error('No encuentro la columna «Mes (AAAA-MM)». Usa la plantilla de Ledger.');
  const claves = matriz[encIdx].map((x) => alias.get(norm(x)) || null);
  const cuerpo = matriz.slice(encIdx + 1);
  if (cuerpo.length > maxFilas) throw new Error(`Máximo ${maxFilas} filas por archivo.`);
  const out = []; const vistos = new Set();
  cuerpo.forEach((f, i) => {
    const nFila = encIdx + i + 2;
    const celdas = claves.map((k, j) => [k, f[j]]).filter(([k]) => k);
    const mesCel = celdas.find(([k]) => k === 'periodo');
    const hayDatos = celdas.some(([k, v]) => k !== 'periodo' && !vacio(v));
    if (!hayDatos) return; // fila en blanco o mes sin movimiento: se ignora
    if (!mesCel || vacio(mesCel[1])) throw new Error(`Fila ${nFila}: falta el mes.`);
    const periodo = periodoDe(mesCel[1]);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo)) throw new Error(`Fila ${nFila}: mes inválido «${mesCel[1]}» (usa AAAA-MM, por ejemplo 2026-05).`);
    if (vistos.has(periodo)) throw new Error(`Fila ${nFila}: el mes ${periodo} está repetido.`);
    vistos.add(periodo);
    const reg = { origen: 'csv', periodo };
    for (const [k, v] of celdas) if (k !== 'periodo' && !vacio(v)) reg[k] = numeroDe(v, nFila, NOMBRE[k]);
    for (const c of cols) if (reg[c] === undefined) reg[c] = (c === 'igv_ventas' || c === 'igv_compras') ? null : 0;
    out.push(reg);
  });
  if (!out.length) throw new Error('No hay meses con datos para importar. Llena al menos una fila.');
  return out;
}

export function descargar(bytes, nombre, tipo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type: tipo })); a.download = nombre;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
