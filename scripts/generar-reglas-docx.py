# Genera docs/Reglas-Ledger-2026.docx con todas las reglas que usa la aplicación (lee los JSON de web/js/data).
import json, sys
from pathlib import Path
from docx import Document
from docx.shared import Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

raiz = Path(__file__).resolve().parent.parent
datos = raiz / 'web' / 'js' / 'data'
R = json.loads((datos / 'reglas-2026.json').read_text(encoding='utf-8'))
C = json.loads((datos / 'cronograma-2026.json').read_text(encoding='utf-8'))
CR = json.loads((datos / 'cronograma-registros-2026.json').read_text(encoding='utf-8'))
uit = R['uit']
S = lambda n: f"S/ {n:,.2f}".replace('.00', '') if n == int(n) else f"S/ {n:,.2f}"
P = lambda x: f"{x*100:g}%"

d = Document()
sec = d.sections[0]
sec.left_margin = sec.right_margin = Cm(2.2); sec.top_margin = sec.bottom_margin = Cm(2)
st = d.styles['Normal']; st.font.name = 'Calibri'; st.font.size = Pt(10.5)
st.element.rPr.rFonts.set(qn('w:eastAsia'), 'Calibri')
VERDE = RGBColor(0x0B, 0x6B, 0x57)
for n, tam in (('Heading 1', 16), ('Heading 2', 13), ('Heading 3', 11)):
    h = d.styles[n]; h.font.name = 'Calibri'; h.font.size = Pt(tam); h.font.bold = True; h.font.color.rgb = VERDE

def sombrear(celda, color):
    tcPr = celda._tc.get_or_add_tcPr(); sh = OxmlElement('w:shd')
    sh.set(qn('w:val'), 'clear'); sh.set(qn('w:color'), 'auto'); sh.set(qn('w:fill'), color); tcPr.append(sh)

def tabla(cab, filas, anchos=None):
    t = d.add_table(rows=1, cols=len(cab)); t.style = 'Table Grid'; t.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, c in enumerate(cab):
        cel = t.rows[0].cells[i]; cel.text = ''; r = cel.paragraphs[0].add_run(c); r.bold = True; r.font.size = Pt(9.5)
        r.font.color.rgb = RGBColor(255, 255, 255); sombrear(cel, '1E3A8A')
    for f in filas:
        cels = t.add_row().cells
        for i, v in enumerate(f):
            cels[i].text = ''; r = cels[i].paragraphs[0].add_run(str(v)); r.font.size = Pt(9.5)
    if anchos:
        for fila in t.rows:
            for i, a in enumerate(anchos): fila.cells[i].width = Cm(a)
    # repetir encabezado
    trPr = t.rows[0]._tr.get_or_add_trPr(); e = OxmlElement('w:tblHeader'); e.set(qn('w:val'), 'true'); trPr.append(e)
    d.add_paragraph()
    return t

def parrafo(t, negrita=False):
    p = d.add_paragraph(); r = p.add_run(t); r.bold = negrita; return p
def vinetas(items):
    for i in items: d.add_paragraph(i, style='List Bullet')

# ---- Portada
p = d.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('\n\n\nLedger'); r.font.size = Pt(40); r.bold = True; r.font.color.rgb = VERDE
p = d.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('Reglas tributarias aplicadas — ejercicio 2026'); r.font.size = Pt(18)
p = d.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run(f"Versión de reglas {R['version']} · vigencia {R['vigencia']['desde']} a {R['vigencia']['hasta']}"); r.font.size = Pt(11)
p = d.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('Orientación tributaria para MYPES y personas naturales de Perú. Documento de referencia para su revisión por un contador colegiado.'); r.italic = True
d.add_page_break()

# ---- 1
d.add_heading('1. Alcance y criterios', 1)
parrafo('Este documento reúne todas las reglas, cifras y criterios que Ledger usa para orientar al contribuyente. Se genera automáticamente desde los archivos de datos de la aplicación (reglas-2026.json, cronograma-2026.json y cronograma-registros-2026.json), por lo que refleja exactamente lo que calcula la web.')
vinetas([
    'Ledger es una herramienta de orientación referencial: no presenta declaraciones, no realiza pagos y no almacena la Clave SOL.',
    'Los cálculos son estimaciones. La renta neta real exige ajustes tributarios que solo aplica el contador del contribuyente.',
    'Cada regla indica su norma y su estado de verificación: «verificado» (contrastado con la fuente oficial), «parcial» (la norma o su vigencia necesita confirmación) o «pendiente» (criterio de diseño o dato sin verificar).',
    'No se muestran códigos de tributo para pagar en SUNAT porque no se verificaron contra la fuente oficial.',
])

# ---- 2 Parámetros
d.add_heading('2. Parámetros generales', 1)
tabla(['Parámetro', 'Valor', 'Norma o fuente'], [
    ['Unidad Impositiva Tributaria (UIT) 2026', S(uit), 'Decreto Supremo 301-2025-EF'],
    ['IGV (16% IGV + 2% IPM)', P(R['tasa_igv']), 'Portal SUNAT Emprender'],
    ['Bancarización: monto desde el cual se exigen medios de pago', S(R['bancarizacion_soles']), 'Ley 28194'],
    ['Detracción: monto mínimo de la operación (no se calculan porcentajes)', S(R['detraccion_minimo_soles']), 'RS 183-2004/SUNAT'],
], [7, 3.5, 6])

# ---- 3 Regímenes
d.add_heading('3. Regímenes de tercera categoría', 1)
n = R['nrus']; rer = R['rer']; rmt = R['rmt']; rg = R['rg']
d.add_heading('3.1 Nuevo RUS (NRUS)', 2)
tabla(['Concepto', 'Regla'], [
    ['Quién puede', 'Solo personas naturales y sucesiones indivisas, en una sola unidad de explotación (establecimientos máx. %d)' % n['establecimientos_max']],
    ['Límite anual de ingresos', S(n['limite_anual_ingresos'])],
    ['Límite anual de compras', S(n['limite_anual_compras'])],
    ['Activos fijos máximos (sin predios ni vehículos)', S(n['activos_fijos_max'])],
    ['Comprobantes permitidos', 'Boletas de venta, tickets y guías de remisión (no facturas)'],
    ['Categorías (se define cada mes por el mayor entre ingresos y compras del mes)', '; '.join(f"Categoría {c['cat']}: hasta {S(c['hasta'])} → cuota {S(c['cuota'])}" for c in n['categorias'])],
    ['Libros y declaración anual', 'No lleva libros ni registros contables; sin declaración anual'],
    ['Cuándo se puede ingresar', 'Desde RER, RMT o RG solo en enero; negocio nuevo, solo al inscribirse en el RUC'],
], [6, 10.5])
d.add_heading('3.2 Régimen Especial de Renta (RER)', 2)
tabla(['Concepto', 'Regla'], [
    ['Límite anual de ingresos netos', S(rer['limite_anual_ingresos'])],
    ['Límite anual de compras', S(rer['limite_anual_compras'])],
    ['Activos fijos máximos (sin predios ni vehículos)', S(rer['activos_fijos_max'])],
    ['Personas por turno de trabajo', f"hasta {rer['trabajadores_por_turno_max']}"],
    ['Impuesto a la renta mensual (definitivo)', f"{P(rer['tasa_renta'])} de los ingresos netos del mes"],
    ['IGV', P(R['tasa_igv'])],
    ['Libros', 'Registro de compras y registro de ventas e ingresos'],
    ['Cambios', 'Desde NRUS en cualquier mes; desde RMT o RG solo en enero; de RER a RMT o RG en cualquier mes'],
    ['Exclusiones', 'Actividades excluidas y rentas de fuente extranjera (ver sección 6)'],
], [6, 10.5])
d.add_heading('3.3 Régimen MYPE Tributario (RMT)', 2)
tabla(['Concepto', 'Regla'], [
    ['Límite de ingresos netos anuales', f"{rmt['limite_uit']:,} UIT = {S(rmt['limite_uit']*uit)}. Si se supera en cualquier mes, se pasa al RG por todo el ejercicio. Las empresas vinculadas suman ingresos"],
    ['Pago a cuenta mensual', f"{P(rmt['tasa_pago_cuenta_bajo'])} de los ingresos netos del mes mientras los ingresos del año no superen {rmt['tramo_pago_cuenta_uit']} UIT ({S(rmt['tramo_pago_cuenta_uit']*uit)})"],
    ['Pago a cuenta sobre ese tramo', f"El mayor entre el coeficiente y {P(rmt['tasa_pago_cuenta_minima_alto'])} (art. 85 LIR). Sin coeficiente se usa {P(rmt['tasa_pago_cuenta_minima_alto'])} y se avisa"],
    ['Renta anual', f"{P(rmt['escala'][0]['tasa'])} hasta {rmt['escala'][0]['hasta_uit']} UIT de renta neta ({S(rmt['escala'][0]['hasta_uit']*uit)}) y {P(rmt['escala'][1]['tasa'])} por el exceso"],
    ['Libros por tramo de ingresos', f"Hasta {rmt['tramos_libros_uit'][0]} UIT: ventas, compras y diario simplificado. De {rmt['tramos_libros_uit'][0]} a {rmt['tramos_libros_uit'][1]} UIT: más diario y mayor. De {rmt['tramos_libros_uit'][1]} a {rmt['tramos_libros_uit'][2]:,} UIT: más inventarios y balances (fuentes discrepantes; se pide confirmar)"],
    ['Cambios', 'Desde NRUS o RER en cualquier mes; desde RG en enero'],
    ['IGV', P(R['tasa_igv'])],
], [6, 10.5])
d.add_heading('3.4 Régimen General (RG)', 2)
tabla(['Concepto', 'Regla'], [
    ['Límites', 'Sin límites de ingresos'],
    ['Pago a cuenta mensual', f"Mayor entre ingresos × coeficiente e ingresos × {P(rg['pago_cuenta_minimo'])}. Sin coeficiente se usa {P(rg['pago_cuenta_minimo'])} y se avisa"],
    ['Renta anual', P(rg['tasa_renta'])],
    ['IGV', P(R['tasa_igv'])],
    ['Libros', 'Los mismos tramos del RMT'],
], [6, 10.5])

d.add_heading('3.5 Cálculo mensual y comparación de regímenes', 2)
vinetas([
    'IGV del mes = IGV de ventas − IGV de compras − retenciones y percepciones sufridas − saldo a favor anterior. Si el usuario deja el IGV vacío, se estima al 18% de la base.',
    'El saldo a favor de IGV se arrastra al mes siguiente.',
    'Elegibilidad: cada requisito de los cuadros anteriores bloquea un régimen o lo advierte; la lista de motivos cita la norma.',
    'Comparación anual: se estima la carga de impuesto a la renta de cada régimen elegible (NRUS: cuota de la categoría × 12; RER: ingresos × 1.5%; RMT y RG: renta neta × tasa, con la escala del RMT) sobre la proyección anual, y se recomienda el más barato. No incluye IGV ni costos de cumplimiento.',
    'Proyección anual: ingresos acumulados × 12 / meses transcurridos desde el inicio de actividades. Los límites anuales se comparan sin prorrateo con lo acumulado (criterio conservador). La proyección es una estimación, no una regla legal.',
])

# ---- 4 Otras rentas
d.add_heading('4. Otras categorías de renta', 1)
t = R['trabajo']; s2 = R['segunda_categoria']
d.add_heading('4.1 Primera categoría (alquiler de predios)', 2)
parrafo(f"Tasa efectiva de {P(R['primera_categoria']['tasa_efectiva_sobre_renta_bruta'])} sobre la renta bruta mensual de alquileres (equivale a 5% tras la deducción del 20% y la tasa de 6.25%). Desde 2026 se imputa lo percibido.")
d.add_heading('4.2 Segunda categoría (rentas de capital)', 2)
parrafo(f"Intereses, regalías, alquiler de bienes muebles y ganancia de capital: deducción del {P(s2['deduccion'])} y {P(s2['tasa_renta_neta'])} sobre la renta neta (5% efectivo). Dividendos: {P(s2['tasa_dividendos'])} sin deducción. Se restan las retenciones que le hicieron. Artículos 36 y 52-A del TUO de la Ley del Impuesto a la Renta. No se calculan: exoneraciones por UIT en ganancias de capital, pérdidas de capital y créditos por retenciones.")
d.add_heading('4.3 Cuarta y quinta categoría (trabajo)', 2)
esc = []; ant = 0
for e in t['escala']:
    hasta = e['hasta_uit']
    esc.append([f"Hasta {hasta} UIT ({S(hasta*uit)})" if hasta else f"Exceso sobre {ant} UIT", P(e['tasa'])]); ant = hasta or ant
tabla(['Tramo de renta neta de trabajo', 'Tasa'], esc, [10, 4])
tabla(['Concepto', 'Regla'], [
    ['Deducción de 4ª categoría', f"20% de la renta bruta, con tope de {t['deduccion_20pct_4ta_tope_uit']} UIT ({S(t['deduccion_20pct_4ta_tope_uit']*uit)}) (art. 45 LIR)"],
    ['Deducción fija', f"{t['deduccion_fija_uit']} UIT ({S(t['deduccion_fija_uit']*uit)}) sobre rentas de 4ª y 5ª, una sola vez (art. 46 LIR)"],
    ['Deducciones adicionales', f"Sustentadas y bancarizadas (alquileres, honorarios de salud, servicios de 4ª, hogar), hasta {t['deduccion_adicional_tope_uit']} UIT ({S(t['deduccion_adicional_tope_uit']*uit)})"],
    ['Retención de 4ª', P(t['retencion_4ta'])],
    ['Suspensión de retenciones y pagos a cuenta 2026', f"Hasta {S(t['suspension']['mensual'])} al mes y {S(t['suspension']['anual'])} al año (directores y similares: {S(t['suspension']['directores_mensual'])} y {S(t['suspension']['directores_anual'])}). RS 000390-2025/SUNAT"],
    ['Mezcla con actividad empresarial', 'Si la renta de 4ª se complementa con actividad empresarial, el total se considera renta de 3ª'],
], [6, 10.5])
d.add_heading('4.4 Clasificación automática de las fuentes de ingreso', 2)
parrafo('Ledger deduce la categoría de cada fuente a partir de lo que el usuario declara (por qué le pagan, qué documento emite y 1 o 2 preguntas si hay ambigüedad). Normas: artículos 22, 23, 24, 28, 33 y 34 del TUO de la Ley del Impuesto a la Renta.')
tabla(['Origen', 'Preguntas adicionales'], [
    ['Servicios', '¿Tiene local, empleados a cargo o capital propio, o emite facturas con regularidad? ¿Trabaja con horario fijo, bajo la dirección de un solo cliente y con sus herramientas?'],
    ['Alquiler de inmuebles', '¿Alquilar es parte de la actividad de su empresa o negocio? ¿Quien alquila es una empresa que retiene el impuesto?'],
    ['Alquiler de bienes muebles', '¿Alquilar es parte de la actividad de su empresa o negocio?'],
    ['Venta de activos', '¿Realiza estas ventas de forma habitual?'],
], [4, 12.5])
parrafo('Los casos ambiguos (4ª frente a 3ª o 5ª, habitualidad) se marcan con confianza media o baja y se recomienda revisión de un contador, porque la aplicación no puede comprobar hechos como la subordinación real.')

# ---- 5 Gestión
d.add_heading('5. Reglas de gestión mensual y alertas', 1)
d.add_heading('5.1 Alertas de límites', 2)
tabla(['Uso del límite', 'Nivel de alerta'], [['70% a menos de 90%', 'Aviso'], ['90% a menos de 100%', 'Alto'], ['100% o más', 'Crítico']], [6, 6])
vinetas([
    'Se miden: ingresos y compras anuales, mayor mes de ingresos y de compras (NRUS), activos fijos y personas por turno (RER), ingresos anuales con vinculadas (RMT).',
    'Si el régimen actual ya no cumple los requisitos se emite una alerta crítica con el régimen sugerido y cuándo se puede cambiar.',
    'RMT: aviso informativo al superar o proyectar superar 300 UIT (cambian el pago a cuenta y los libros).',
    'Ventana de enero (diciembre y enero): si otro régimen costaría al menos S/ 1 menos al año y solo se puede ingresar en enero, se informa.',
    'Datos desactualizados: aviso si falta registrar el último mes cerrado.',
    'Suspensión de retenciones de 4ª: aviso si el mayor mes o la proyección anual superan los topes de la sección 4.3.',
])
d.add_heading('5.2 Avisos de vencimiento', 2)
parrafo('Se avisa 5 días antes (aviso), 2 días antes (alto) y el día del vencimiento (crítico). Una declaración vencida se muestra como crítica hasta 90 días después. Las declaraciones marcadas como presentadas o «sin movimiento» no avisan. Los vencimientos salen de los cronogramas de la sección 7.')
d.add_heading('5.3 Regularización anual de tercera categoría (RMT y RG)', 2)
parrafo('Utilidad = ingresos − costos y gastos; la renta neta no es negativa. Impuesto: RMT con la escala 10% / 29.5%; RG al 29.5%. Saldo = impuesto − (pagos a cuenta + saldo a favor anterior + retenciones). En NRUS y RER el impuesto mensual es definitivo y no hay regularización. Es una estimación: no aplica ajustes tributarios ni participación de trabajadores.')
d.add_heading('5.4 Caja frente a impuestos', 2)
parrafo('La reserva para SUNAT es la suma de los impuestos calculados de los periodos aún no pagados (se excluyen los pagados y los «sin movimiento»). La cuenta de detracciones solo sirve para pagar tributos: su saldo (depositado − usado) se aplica primero a cubrir la reserva.')
d.add_heading('5.5 Libros obligatorios por tramo', 2)
tabla(['Régimen / tramo', 'Libros'], [
    ['NRUS', 'Ninguno'],
    ['RER', 'Registro de compras; registro de ventas e ingresos'],
    [f"RMT/RG hasta {rmt['tramos_libros_uit'][0]} UIT", 'Compras, ventas e ingresos, diario de formato simplificado'],
    [f"RMT/RG más de {rmt['tramos_libros_uit'][0]} hasta {rmt['tramos_libros_uit'][1]} UIT", 'Compras, ventas e ingresos, diario y mayor'],
    [f"RMT/RG más de {rmt['tramos_libros_uit'][1]} UIT", 'Compras, ventas e ingresos, diario, mayor, inventarios y balances (se pide confirmar la lista exacta)'],
], [6, 10.5])
parrafo('Fuente: SUNAT Emprender y RS 234-2006/SUNAT (modificada por RS 045-2017/SUNAT). Se avisa cuando el ingreso proyectado cruza un tramo.')
d.add_heading('5.6 Validador de compras (crédito fiscal)', 2)
tabla(['Verificación', 'Resultado'], [
    ['RUC del proveedor de 11 dígitos con dígito verificador (módulo 11) y prefijo válido', 'Si no es válido: no hay crédito fiscal (alto)'],
    ['Tipo de documento: boleta de venta, ticket de máquina registradora y «otro»', 'No dan derecho a crédito fiscal'],
    ['Factura y nota de débito: IGV frente a 18% de la base (tolerancia S/ 0.10 + 0.05% de la base)', 'Aviso si no coincide'],
    ['Base + IGV frente al total (tolerancia S/ 0.10)', 'Aviso si no coincide'],
    ['Fecha de emisión posterior al periodo en que se registra', 'Alto'],
    ['Más de 12 meses entre la emisión y el registro (art. 2 de la Ley 29215)', 'Sin crédito fiscal'],
    ['Compra no relacionada con el giro del negocio (principio de causalidad)', 'Sin crédito fiscal ni gasto deducible'],
    [f"Total desde {S(R['bancarizacion_soles'])} pagado en efectivo (Ley 28194)", 'Sin crédito fiscal ni gasto'],
    [f"Operación sujeta a detracción de más de {S(R['detraccion_minimo_soles'])} sin depósito registrado", 'Alto: se puede perder el crédito fiscal'],
], [10, 6.5])
parrafo('Resultado final por comprobante: «sí» (usable), «revisar» o «no». El resumen suma el IGV usable, el IGV por revisar y el IGV perdido.')
d.add_heading('5.7 Detección de inconsistencias', 2)
vinetas([
    'Mes sin registrar entre meses registrados (aviso).',
    'Declaración «sin movimiento» en un mes con ingresos o compras (alto).',
    'IGV de ventas que se aparta del 18% de los ingresos por más de la mayor cantidad entre S/ 1 y 2% (informativo: puede haber ventas exoneradas o inafectas).',
    'Tres meses seguidos con compras mayores a las ventas (informativo).',
    'Retenciones o percepciones que generan saldo a favor de IGV (informativo).',
    'IGV de compras registrado que no cuadra con la suma del detalle de comprobantes, con diferencia mayor a S/ 1 (aviso).',
    'Declaración presentada de un mes anterior sin pago registrado y con impuesto calculado (alto).',
])
d.add_heading('5.8 Importación de archivos del SIRE y de Excel', 2)
parrafo('El importador del SIRE reconoce columnas por nombre; los tipos de documento desconocidos se tratan como «otro». La importación mensual desde Excel o CSV acepta meses como AAAA-MM, MM/AAAA o fecha de Excel, ignora meses sin movimiento y rechaza meses repetidos (máx. 600 filas y 2 MB).')

# ---- 6 Actividades
d.add_heading('6. Actividades excluidas por régimen', 1)
tabla(['Actividad', 'Regímenes que excluye'], [[a['label'], ', '.join(a['excluye'])] for a in R['actividades']], [11, 5.5])

# ---- 7 Cronogramas
d.add_heading('7. Cronogramas de vencimiento 2026', 1)
parrafo(C['fuente'], True)
parrafo('Declaración y pago mensual por último dígito del RUC (columna «BC» = buenos contribuyentes). Cada fila es el periodo tributario.')
tabla(['Periodo'] + [f"RUC {c}" if c != 'BC' else 'BC' for c in C['columnas']], [[p] + v for p, v in C['periodos'].items()])
if 'periodos' in CR:
    parrafo(CR.get('fuente', 'Cronograma de atraso de registros electrónicos'), True)
    cab = CR.get('columnas', C['columnas'])
    tabla(['Periodo'] + [f"RUC {c}" if c != 'BC' else 'BC' for c in cab], [[p] + v for p, v in CR['periodos'].items()])

# ---- 8 Catálogo
d.add_heading('8. Catálogo de reglas con norma y estado de verificación', 1)
ETQ = {'verificado': 'verificado en fuente oficial', 'parcial': 'parcial: confirmar', 'pendiente': 'pendiente'}
tabla(['#', 'Regla', 'Norma o fuente', 'Estado'], [[i + 1, x['regla'], x['norma'], ETQ.get(x['estado'], x['estado'])] for i, x in enumerate(R['catalogo'])], [0.8, 8, 5, 2.7])

d.add_heading('9. Espacio para observaciones del revisor', 1)
tabla(['Regla (#)', 'Observación', 'Conforme (sí/no)', 'Fecha'], [['', '', '', ''] for _ in range(8)], [2, 9, 3, 2.5])

# pie de página
pie = sec.footer.paragraphs[0]; pie.alignment = WD_ALIGN_PARAGRAPH.CENTER
rr = pie.add_run(f"Ledger · reglas {R['version']} · orientación referencial, no constituye asesoría tributaria"); rr.font.size = Pt(8)

salida = raiz / 'docs' / 'Reglas-Ledger-2026.docx'
d.save(salida); print('OK', salida)
