// Escritor y lector mínimo de .xlsx (ZIP + XML), sin dependencias. Sirve para la plantilla y la exportación
// de Ledger y para leer hojas simples (incluidas las que guarda Excel). Funciona en navegador y en Node 18+.

const enc = new TextEncoder();
const dec = new TextDecoder();

// ---------- CRC32 y ZIP ----------
const TABLA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = TABLA_CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function unir(trozos) {
  const total = trozos.reduce((t, x) => t + x.length, 0);
  const out = new Uint8Array(total); let p = 0;
  for (const x of trozos) { out.set(x, p); p += x.length; }
  return out;
}

/** archivos: [{ nombre, datos: Uint8Array|string }] -> Uint8Array (ZIP sin compresión). */
export function crearZip(archivos) {
  const locales = []; const centrales = []; let pos = 0;
  const fecha = (1 << 5) | 1; // 1980-01-01, suficiente
  for (const a of archivos) {
    const nombre = enc.encode(a.nombre);
    const datos = typeof a.datos === 'string' ? enc.encode(a.datos) : a.datos;
    const crc = crc32(datos);
    const loc = new Uint8Array(30 + nombre.length); const v = new DataView(loc.buffer);
    v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true); v.setUint16(8, 0, true);
    v.setUint16(10, 0, true); v.setUint16(12, fecha, true); v.setUint32(14, crc, true); v.setUint32(18, datos.length, true); v.setUint32(22, datos.length, true);
    v.setUint16(26, nombre.length, true); v.setUint16(28, 0, true); loc.set(nombre, 30);
    const cen = new Uint8Array(46 + nombre.length); const w = new DataView(cen.buffer);
    w.setUint32(0, 0x02014b50, true); w.setUint16(4, 20, true); w.setUint16(6, 20, true); w.setUint16(8, 0x0800, true); w.setUint16(10, 0, true);
    w.setUint16(12, 0, true); w.setUint16(14, fecha, true); w.setUint32(16, crc, true); w.setUint32(20, datos.length, true); w.setUint32(24, datos.length, true);
    w.setUint16(28, nombre.length, true); w.setUint32(42, pos, true); cen.set(nombre, 46);
    locales.push(loc, datos); centrales.push(cen); pos += loc.length + datos.length;
  }
  const dirCentral = unir(centrales);
  const fin = new Uint8Array(22); const f = new DataView(fin.buffer);
  f.setUint32(0, 0x06054b50, true); f.setUint16(8, archivos.length, true); f.setUint16(10, archivos.length, true);
  f.setUint32(12, dirCentral.length, true); f.setUint32(16, pos, true);
  return unir([...locales, dirCentral, fin]);
}

async function inflar(bytes) {
  const flujo = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(flujo).arrayBuffer());
}

/** Lee un ZIP y devuelve Map(nombre -> Uint8Array). Soporta "stored" y "deflate". */
export async function leerZip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let fin = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error('El archivo no es un Excel (.xlsx) válido.');
  const n = v.getUint16(fin + 10, true); let p = v.getUint32(fin + 16, true);
  const salida = new Map();
  for (let k = 0; k < n; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('El archivo Excel está dañado.');
    const metodo = v.getUint16(p + 10, true); const comp = v.getUint32(p + 20, true);
    const lnom = v.getUint16(p + 28, true); const lext = v.getUint16(p + 30, true); const lcom = v.getUint16(p + 32, true); const off = v.getUint32(p + 42, true);
    const nombre = dec.decode(bytes.subarray(p + 46, p + 46 + lnom));
    const ini = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true);
    const crudo = bytes.subarray(ini, ini + comp);
    if (metodo === 0) salida.set(nombre, crudo);
    else if (metodo === 8) salida.set(nombre, await inflar(crudo));
    else throw new Error('Compresión de Excel no soportada.');
    p += 46 + lnom + lext + lcom;
  }
  return salida;
}

// ---------- Escritura de hojas ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const letraCol = (i) => { let s = ''; for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };

// Estilos disponibles para las celdas (índice en cellXfs).
export const ESTILO = { normal: 0, encabezado: 1, dinero: 2, texto: 3, mes: 4, nota: 5, titulo: 6, parrafo: 7, totalDinero: 8, totalTexto: 9, banner: 10, paso: 11 };

const BORDE = '<color rgb="FFC7D3EA"/>';
const ESTILOS_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  + '<numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;S/ &quot;#,##0.00"/></numFmts>'
  + '<fonts count="6">'
  + '<font><sz val="11"/><color rgb="FF1F2937"/><name val="Calibri"/></font>'
  + '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>'
  + '<font><i/><sz val="10"/><color rgb="FF5B6B86"/><name val="Calibri"/></font>'
  + '<font><b/><sz val="18"/><color rgb="FF1E3A8A"/><name val="Calibri"/></font>'
  + '<font><b/><sz val="11"/><color rgb="FF1E3A8A"/><name val="Calibri"/></font>'
  + '<font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>'
  + '<fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
  + '<fill><patternFill patternType="solid"><fgColor rgb="FF1E3A8A"/><bgColor indexed="64"/></patternFill></fill>'
  + '<fill><patternFill patternType="solid"><fgColor rgb="FFE4ECFA"/><bgColor indexed="64"/></patternFill></fill>'
  + '<fill><patternFill patternType="solid"><fgColor rgb="FFD3E0F8"/><bgColor indexed="64"/></patternFill></fill>'
  + '<fill><patternFill patternType="solid"><fgColor rgb="FF3B66D6"/><bgColor indexed="64"/></patternFill></fill>'
  + '<fill><patternFill patternType="solid"><fgColor rgb="FFF3F7FE"/><bgColor indexed="64"/></patternFill></fill></fills>'
  + '<borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border>'
  + `<border><left style="thin">${BORDE}</left><right style="thin">${BORDE}</right><top style="thin">${BORDE}</top><bottom style="thin">${BORDE}</bottom><diagonal/></border>`
  + `<border><left style="thin">${BORDE}</left><right style="thin">${BORDE}</right><top style="medium"><color rgb="FF1E3A8A"/></top><bottom style="thin">${BORDE}</bottom><diagonal/></border></borders>`
  + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  + '<cellXfs count="12">'
  + '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
  + '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'
  + '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'
  + '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'
  + '<xf numFmtId="49" fontId="4" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
  + '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'
  + '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>'
  + '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>'
  + '<xf numFmtId="164" fontId="4" fillId="4" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'
  + '<xf numFmtId="0" fontId="4" fillId="4" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
  + '<xf numFmtId="0" fontId="5" fillId="5" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>'
  + '<xf numFmtId="0" fontId="0" fillId="6" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1" indent="1"/></xf>'
  + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
  + '<tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/></styleSheet>';

/** celda: valor suelto o { v, e, f } con v = texto | número | null, e = índice de ESTILO y f = fórmula opcional (v es su valor guardado). */
function celdaXml(ref, c) {
  const o = c !== null && typeof c === 'object' ? c : { v: c };
  const s = o.e ? ` s="${o.e}"` : '';
  if (o.f) return `<c r="${ref}"${s}><f>${esc(o.f)}</f><v>${Number.isFinite(o.v) ? o.v : 0}</v></c>`;
  if (o.v === null || o.v === undefined || o.v === '') return `<c r="${ref}"${s}/>`;
  if (typeof o.v === 'number' && Number.isFinite(o.v)) return `<c r="${ref}"${s}><v>${o.v}</v></c>`;
  return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(o.v)}</t></is></c>`;
}

const refCelda = (f, c) => letraCol(c) + (f + 1);
const textoCelda = (c) => (c !== null && typeof c === 'object' ? c.v : c);

function tablaDe(h) {
  const t = h.tabla; if (!t) return null;
  const cab = h.filas[t.fila].slice(t.desde, t.hasta + 1).map((c) => String(textoCelda(c)));
  const fin = t.ultima + (t.totales ? 1 : 0);
  return { ...t, cab, ref: `${refCelda(t.fila, t.desde)}:${refCelda(fin, t.hasta)}`, refFiltro: `${refCelda(t.fila, t.desde)}:${refCelda(t.ultima, t.hasta)}` };
}

function tablaXml(t, id) {
  const cols = t.cab.map((n, i) => {
    const extra = t.totales ? (i === 0 ? ' totalsRowLabel="Total"' : (t.sumar && t.sumar[i] ? ' totalsRowFunction="sum"' : '')) : '';
    return `<tableColumn id="${i + 1}" name="${esc(n)}"${extra}/>`;
  }).join('');
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + `<table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="${id}" name="${t.nombre}" displayName="${t.nombre}" ref="${t.ref}"${t.totales ? ' totalsRowCount="1"' : ''}>`
    + `<autoFilter ref="${t.refFiltro}"/><tableColumns count="${t.cab.length}">${cols}</tableColumns>`
    + '<tableStyleInfo name="TableStyleMedium2" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>';
}

function hojaXml(h, tieneTabla) {
  const nsR = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const cols = (h.anchos || []).map((a, i) => `<col min="${i + 1}" max="${i + 1}" width="${a}" customWidth="1"/>`).join('');
  const panel = h.congelar ? `<pane ySplit="${h.congelar}" topLeftCell="A${h.congelar + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="B${h.congelar + 1}" sqref="B${h.congelar + 1}"/>` : '';
  const filas = h.filas.map((f, i) => {
    const alto = h.altos && h.altos[i] ? ` ht="${h.altos[i]}" customHeight="1"` : '';
    return `<row r="${i + 1}"${alto}>${f.map((c, j) => celdaXml(letraCol(j) + (i + 1), c)).join('')}</row>`;
  }).join('');
  const mezclas = h.mezclas && h.mezclas.length ? `<mergeCells count="${h.mezclas.length}">${h.mezclas.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : '';
  const vals = h.validaciones && h.validaciones.length ? `<dataValidations count="${h.validaciones.length}">${h.validaciones.map((v) => {
    const msg = v.aviso ? ` showInputMessage="1" promptTitle="${esc(String(v.titulo || '').slice(0, 32))}" prompt="${esc(String(v.aviso).slice(0, 255))}"` : '';
    return `<dataValidation type="decimal" operator="greaterThanOrEqual" allowBlank="1"${msg} showErrorMessage="1" errorTitle="Solo números" error="${esc(v.error || 'Escribe un número positivo, sin el símbolo S/. Ejemplo: 1250.50')}" sqref="${v.ref}"><formula1>0</formula1></dataValidation>`;
  }).join('')}</dataValidations>` : '';
  const pestana = `<sheetPr>${h.color ? `<tabColor rgb="${h.color}"/>` : ''}<pageSetUpPr fitToPage="1"/></sheetPr>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${nsR}">${pestana}`
    + `<sheetViews><sheetView workbookViewId="0"${h.sinCuadricula ? ' showGridLines="0"' : ''}${h.activa ? ' tabSelected="1"' : ''}>${panel}</sheetView></sheetViews>`
    + `<sheetFormatPr defaultRowHeight="18"/>${cols ? `<cols>${cols}</cols>` : ''}<sheetData>${filas}</sheetData>${mezclas}${vals}`
    + '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>'
    + `<pageSetup paperSize="9" orientation="${h.horizontal ? 'landscape' : 'portrait'}" fitToHeight="0"/>`
    + (tieneTabla ? '<tableParts count="1"><tablePart r:id="rId1"/></tableParts>' : '') + '</worksheet>';
}

/** hojas: [{ nombre, anchos?, altos?, congelar?, sinCuadricula?, color?, horizontal?, mezclas?, validaciones?, tabla?, filas }] -> Uint8Array (.xlsx).
 *  tabla: { nombre, fila, desde, hasta, ultima, totales?, sumar? } convierte el rango en una tabla real de Excel (filtros, bandas y fila de totales). */
export function crearXlsx(hojas, { titulo = 'Ledger', autor = 'Ledger' } = {}) {
  const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const nsR = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const tablas = hojas.map((h) => tablaDe(h)); let nTabla = 0;
  const idsTabla = tablas.map((t) => (t ? ++nTabla : 0));
  const ahora = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const tipos = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
    + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
    + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
    + '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>'
    + '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>'
    + hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')
    + idsTabla.filter(Boolean).map((n) => `<Override PartName="/xl/tables/table${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>`).join('') + '</Types>';
  const raiz = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
    + '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>'
    + '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>';
  const core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'
    + `<dc:title>${esc(titulo)}</dc:title><dc:creator>${esc(autor)}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${ahora}</dcterms:created></cp:coreProperties>`;
  const app = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Ledger</Application></Properties>';
  const libro = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="${ns}" xmlns:r="${nsR}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>`
    + hojas.map((h, i) => `<sheet name="${esc(h.nombre.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>';
  const relLibro = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')
    + `<Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
  const partes = [
    { nombre: '[Content_Types].xml', datos: tipos }, { nombre: '_rels/.rels', datos: raiz },
    { nombre: 'docProps/core.xml', datos: core }, { nombre: 'docProps/app.xml', datos: app },
    { nombre: 'xl/workbook.xml', datos: libro }, { nombre: 'xl/_rels/workbook.xml.rels', datos: relLibro },
    { nombre: 'xl/styles.xml', datos: ESTILOS_XML },
  ];
  hojas.forEach((h, i) => {
    partes.push({ nombre: `xl/worksheets/sheet${i + 1}.xml`, datos: hojaXml({ ...h, activa: i === 0 }, !!tablas[i]) });
    if (tablas[i]) {
      partes.push({ nombre: `xl/worksheets/_rels/sheet${i + 1}.xml.rels`, datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table${idsTabla[i]}.xml"/></Relationships>` });
      partes.push({ nombre: `xl/tables/table${idsTabla[i]}.xml`, datos: tablaXml(tablas[i], idsTabla[i]) });
    }
  });
  return crearZip(partes);
}

// ---------- Lectura ----------
const desescapar = (s) => s.replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const textoDe = (xml) => { let t = ''; for (const m of xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)) t += m[1]; return desescapar(t); };
const colIndice = (letras) => { let n = 0; for (const ch of letras) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };

/** Devuelve [{ nombre, filas: [[valor...]...] }]; los números llegan como number y el resto como texto. */
export async function leerXlsx(bytes) {
  const zip = await leerZip(bytes);
  const leer = (n) => { const d = zip.get(n); return d ? dec.decode(d) : null; };
  const libro = leer('xl/workbook.xml'); const rels = leer('xl/_rels/workbook.xml.rels');
  if (!libro || !rels) throw new Error('El archivo no parece un libro de Excel (.xlsx).');
  const destinos = new Map();
  for (const m of rels.matchAll(/<Relationship\b([^>]*)>/g)) {
    const id = /Id="([^"]*)"/.exec(m[1]); const to = /Target="([^"]*)"/.exec(m[1]);
    if (id && to) destinos.set(id[1], to[1].startsWith('/') ? to[1].slice(1) : `xl/${to[1]}`);
  }
  const compartidas = [];
  const ss = leer('xl/sharedStrings.xml');
  if (ss) for (const m of ss.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) compartidas.push(textoDe(m[1]));
  const hojas = [];
  for (const m of libro.matchAll(/<sheet\b([^>]*)>/g)) {
    const nombre = /name="([^"]*)"/.exec(m[1]); const rid = /r:id="([^"]*)"/.exec(m[1]);
    if (!nombre || !rid) continue;
    const xml = leer(destinos.get(rid[1]) || '');
    if (!xml) continue;
    const filas = [];
    for (const f of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const rn = /\sr="(\d+)"/.exec(` ${f[1]}`); const idx = rn ? Number(rn[1]) - 1 : filas.length;
      const fila = [];
      for (const c of (f[2] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = /\sr="([A-Z]+)\d+"/.exec(` ${c[1]}`); if (!ref) continue;
        const tipo = /\st="([^"]*)"/.exec(` ${c[1]}`); const cuerpo = c[2] || '';
        let val = null;
        if (tipo && tipo[1] === 'inlineStr') val = textoDe(cuerpo);
        else {
          const v = /<v>([\s\S]*?)<\/v>/.exec(cuerpo);
          if (v) {
            const crudo = desescapar(v[1]);
            if (tipo && tipo[1] === 's') val = compartidas[Number(crudo)] ?? '';
            else if (tipo && (tipo[1] === 'str' || tipo[1] === 'e')) val = crudo;
            else if (tipo && tipo[1] === 'b') val = crudo === '1' ? 'VERDADERO' : 'FALSO';
            else { const n = Number(crudo); val = Number.isFinite(n) ? n : crudo; }
          }
        }
        fila[colIndice(ref[1])] = val;
      }
      filas[idx] = fila;
    }
    hojas.push({ nombre: desescapar(nombre[1]), filas: Array.from(filas, (x) => x || []) });
  }
  return hojas;
}
