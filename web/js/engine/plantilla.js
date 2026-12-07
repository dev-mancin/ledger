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
const letra = (i) => { let s = ''; for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
const vacias = (n, e) => Array.from({ length: n }, () => ({ v: null, e }));

// Hoja "Registros": banner, nota, tabla de Excel (filtros, bandas, validación de números y fila de totales).
function hojaRegistros(cols, NOMBRE, filasDatos, ejercicio) {
  const nc = 1 + cols.length; const n = Math.max(filasDatos.length, 1); const fCab = 2; const ini = fCab + 1; const fin = fCab + n; // fin = última fila de datos (0-based)
  const cab = [{ v: COL_MES, e: ESTILO.encabezado }, ...cols.map((c) => ({ v: NOMBRE[c], e: ESTILO.encabezado }))];
  const datos = (filasDatos.length ? filasDatos : [{ periodo: '' }]).map((f) => [{ v: f.periodo, e: ESTILO.mes }, ...cols.map((c) => ({ v: f[c] == null ? null : Number(f[c]), e: ESTILO.dinero }))]);
  const suma = (j) => datos.reduce((t, fila) => t + (Number(fila[j].v) || 0), 0);
  const total = [{ v: 'Total', e: ESTILO.totalTexto }, ...cols.map((_, k) => ({ f: `SUBTOTAL(109,${letra(k + 1)}${ini + 1}:${letra(k + 1)}${fin + 1})`, v: suma(k + 1), e: ESTILO.totalDinero }))];
  const filas = [
    [{ v: `Registros mensuales ${ejercicio}`, e: ESTILO.titulo }, ...vacias(nc - 1, ESTILO.titulo)],
    [{ v: 'Una fila por mes, solo números (sin S/). Los meses sin movimiento se dejan vacíos. Al elegir una celda verás qué escribir en esa columna.', e: ESTILO.nota }, ...vacias(nc - 1, ESTILO.nota)],
    cab, ...datos, total,
  ];
  return {
    nombre: 'Registros', anchos: [17, ...cols.map(() => 20)], altos: [36, 32, 56], congelar: fCab + 1, color: 'FF3B66D6', horizontal: true,
    mezclas: [`A1:${letra(nc - 1)}1`, `A2:${letra(nc - 1)}2`], filas,
    tabla: { nombre: 'tblRegistros', fila: fCab, desde: 0, hasta: nc - 1, ultima: fin, totales: true, sumar: [false, ...cols.map(() => true)] },
    validaciones: cols.map((c, k) => ({ ref: `${letra(k + 1)}${ini + 1}:${letra(k + 1)}${fin + 1}`, titulo: NOMBRE[c], aviso: AYUDA[c] ? AYUDA[c][0] : '' })),
  };
}

/** Plantilla .xlsx: hoja "Registros" (tabla con los 12 meses y solo las columnas que aplican) y hoja "Instrucciones". */
export function crearPlantillaXlsx({ cols, NOMBRE, ejercicio }) {
  const hoja = hojaRegistros(cols, NOMBRE, mesesDe(ejercicio).map((periodo) => ({ periodo })), ejercicio);
  const t = (v, e = ESTILO.paso) => ({ v, e });
  const pasos = [
    'Ve a la hoja «Registros»: hay una fila por mes del ejercicio ' + ejercicio + '.',
    'Escribe solo números, sin el símbolo S/ ni espacios (ejemplo: 12500.50). Los montos van sin IGV, salvo las columnas de IGV.',
    'Si un mes no tuvo movimiento, deja la fila vacía: Ledger la ignora y no borra lo que ya tengas guardado.',
    'No cambies los títulos de la fila de encabezado ni el orden de las columnas. La primera columna es el mes en formato AAAA-MM (2026-05).',
    'La fila «Total» se calcula sola; Ledger no la importa.',
    'Guarda el archivo y súbelo en Ledger → Registros → «Importar desde archivo». Si un mes ya existe, se reemplaza.',
  ];
  const nCol = 3; const filas = []; const altos = []; const mezclas = [];
  const fila = (celdas, alto) => { filas.push(celdas); altos.push(alto || 0); return filas.length; };
  const ancho = (e, v) => [{ v, e }, ...vacias(nCol - 1, e)];
  let r = fila(ancho(ESTILO.titulo, 'Cómo usar esta plantilla'), 36); mezclas.push(`A${r}:C${r}`);
  r = fila(ancho(ESTILO.nota, 'Ledger nunca te pide tu Clave SOL. Los totales los sacas de tus reportes SIRE o de tu sistema de facturación.'), 30); mezclas.push(`A${r}:C${r}`);
  pasos.forEach((p, i) => { r = fila(ancho(ESTILO.paso, `${i + 1}.  ${p}`), 36); mezclas.push(`A${r}:C${r}`); });
  fila([]);
  r = fila(ancho(ESTILO.banner, 'Qué va en cada columna'), 28); mezclas.push(`A${r}:C${r}`);
  const fCab = filas.length;
  fila([t('Columna', ESTILO.encabezado), t('Qué escribir', ESTILO.encabezado), t('Ejemplo', ESTILO.encabezado)], 26);
  fila([t(COL_MES, ESTILO.texto), t('Año y mes del registro, con guion. Ya viene escrito en la plantilla.', ESTILO.texto), t('2026-05', ESTILO.mes)], 32);
  cols.forEach((c) => fila([t(NOMBRE[c], ESTILO.texto), t(AYUDA[c][0], ESTILO.texto), { v: AYUDA[c][1], e: ESTILO.dinero }], 32));
  return crearXlsx([hoja, {
    nombre: 'Instrucciones', anchos: [38, 78, 16], altos, sinCuadricula: true, color: 'FF1E3A8A', mezclas, filas,
    tabla: { nombre: 'tblColumnas', fila: fCab, desde: 0, hasta: 2, ultima: filas.length - 1 },
  }], { titulo: `Plantilla de registros ${ejercicio} · Ledger` });
}

/** Exporta los registros guardados con el mismo formato de la plantilla (se puede volver a importar). */
export function exportarRegistrosXlsx({ cols, NOMBRE, registros, ejercicio }) {
  return crearXlsx([hojaRegistros(cols, NOMBRE, registros, ejercicio)], { titulo: `Registros ${ejercicio} · Ledger` });
}

/** Informe mensual en Excel: tabla «Concepto / Valor» con formato, más las advertencias del mes. */
export function exportarInformeXlsx({ titulo, subtitulo, filas, advertencias = [] }) {
  const n = Math.max(filas.length, 1);
  const hoja = [
    [{ v: titulo, e: ESTILO.titulo }, { v: null, e: ESTILO.titulo }],
    [{ v: subtitulo, e: ESTILO.nota }, { v: null, e: ESTILO.nota }],
    [{ v: 'Concepto', e: ESTILO.encabezado }, { v: 'Valor', e: ESTILO.encabezado }],
    ...(filas.length ? filas : [['', '']]).map(([k, v]) => [{ v: String(k), e: ESTILO.texto }, typeof v === 'number' ? { v, e: ESTILO.dinero } : { v: v == null ? '' : String(v), e: ESTILO.texto }]),
  ];
  const mezclas = ['A1:B1', 'A2:B2']; const altos = [36, 28, 30];
  if (advertencias.length) {
    hoja.push([]); advertencias.forEach((a) => { hoja.push([{ v: a, e: ESTILO.nota }, { v: null, e: ESTILO.nota }]); mezclas.push(`A${hoja.length}:B${hoja.length}`); altos[hoja.length - 1] = 30; });
  }
  hoja.push([]); hoja.push([{ v: 'Estimación referencial generada por Ledger. Verifica con tu contador y en SUNAT antes de declarar.', e: ESTILO.nota }, { v: null, e: ESTILO.nota }]);
  mezclas.push(`A${hoja.length}:B${hoja.length}`); altos[hoja.length - 1] = 30;
  return crearXlsx([{
    nombre: 'Informe', anchos: [46, 24], altos, congelar: 3, color: 'FF3B66D6', mezclas, filas: hoja,
    tabla: { nombre: 'tblInforme', fila: 2, desde: 0, hasta: 1, ultima: 2 + n },
  }], { titulo: `${titulo} · Ledger` });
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
    if (mesCel && ['total', 'totales'].includes(norm(mesCel[1]))) return; // fila de totales de la plantilla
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
