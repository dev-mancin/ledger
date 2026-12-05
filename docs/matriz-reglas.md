# Matriz de reglas 2026 (versión 2026.1)

Generada desde `web/js/data/reglas-2026.json`. Estado global: **BORRADOR: pendiente de validación por contador colegiado**.

| Regla | Norma | Estado |
|---|---|---|
| UIT 2026 = S/ 5,500 | Decreto Supremo 301-2025-EF | verificado |
| NRUS: ingresos y compras hasta S/ 96,000 al año o S/ 8,000 al mes; activos fijos hasta S/ 70,000; un solo establecimiento | DL 937 (TUO) y DS 097-2004-EF; portal SUNAT Emprender | verificado |
| NRUS: categoría 1 hasta S/ 5,000 (cuota S/ 20); categoría 2 hasta S/ 8,000 (cuota S/ 50); la categoría se define cada mes | Portal SUNAT Orientación | verificado |
| NRUS: solo boletas de venta, tickets y guías de remisión; sin libros ni declaración anual | Portal SUNAT Emprender | verificado |
| NRUS: desde RER, RMT o RG solo se ingresa en enero; negocio nuevo solo al inscribirse en el RUC | Portal SUNAT Emprender | verificado |
| RER: ingresos y compras hasta S/ 525,000 al año; activos fijos hasta S/ 126,000; hasta 10 personas por turno | TUO de la Ley del Impuesto a la Renta, arts. 117 a 124 (DS 179-2004-EF); portal SUNAT Emprender | verificado |
| RER: renta de 1.5% de los ingresos netos mensuales; IGV de 18% (16% IGV + 2% IPM); libros: registros de ventas y compras | Portal SUNAT Emprender | verificado |
| RER: exclusión de actividades (construcción, transporte, notarios y afines, espectáculos, casinos, agencias, inmuebles, combustibles, depósitos aduaneros, y por CIIU: médicos, veterinarias, jurídicas, contabilidad, arquitectura e ingeniería, informática, asesoramiento empresarial) y de rentas de fuente extranjera | Portal SUNAT Emprender; art. 118 TUO LIR | verificado |
| RER: desde NRUS cualquier mes; desde RMT o RG solo en enero; de RER a RMT o RG en cualquier mes | Arts. 119, 121 y 122 TUO LIR | verificado |
| RMT: ingresos netos hasta 1,700 UIT al año; si se supera en cualquier mes, se pasa al RG por todo el ejercicio; empresas vinculadas suman ingresos | DL 1269 arts. 1, 3 y 9; portal SUNAT Emprender | verificado |
| RMT: pago a cuenta de 1% si los ingresos del año no superan 300 UIT; sobre 300 UIT rige el art. 85 de la LIR (mayor entre coeficiente y 1.5%) | DL 1269 art. 6; art. 85 TUO LIR | parcial |
| RMT: renta anual 10% hasta 15 UIT de renta neta y 29.5% por el exceso | DL 1269 art. 5 (texto de 2016; confirmar vigencia) | parcial |
| RMT/RG: hasta 300 UIT, ventas, compras y diario simplificado; 300 a 500 UIT, más diario y mayor; 500 a 1,700 UIT, más inventarios y balances | Portal SUNAT Emprender | verificado |
| RMT: desde NRUS o RER en cualquier mes; desde RG en enero | Portal SUNAT Emprender | verificado |
| RG: pago a cuenta mensual = mayor entre ingresos × coeficiente e ingresos × 1.5%; IGV de 18% | Portal SUNAT Emprender | verificado |
| RG: tasa del impuesto a la renta anual de 29.5% | Art. 55 TUO LIR (no leído en esta sesión) | parcial |
| Rentas de trabajo (4ª y 5ª): escala acumulativa 8% hasta 5 UIT, 14% hasta 20 UIT, 17% hasta 35 UIT, 20% hasta 45 UIT y 30% por el exceso | Art. 53 TUO LIR (Ley 30296) | verificado |
| Deducción de 20% de la renta bruta de 4ª (tope 24 UIT) y de 7 UIT fijas sobre 4ª y 5ª (una sola vez) | Arts. 45 y 46 TUO LIR | verificado |
| Deducciones adicionales sustentadas y bancarizadas hasta 3 UIT (alquileres, honorarios de salud, servicios 4ª, hogar) | Art. 46 TUO LIR; SUNAT Personas | parcial |
| Suspensión de retenciones y pagos a cuenta de 4ª 2026: hasta S/ 4,010 al mes y S/ 48,125 al año (directores y similares: S/ 3,208 y S/ 38,500); retención de 8% | Resolución de Superintendencia 000390-2025/SUNAT; SUNAT Personas | verificado |
| 1ª categoría (alquileres): tasa efectiva de 5% sobre la renta bruta; desde 2026 se imputa lo percibido | Orientación SUNAT (rentas de primera categoría) | parcial |
| Si la renta de 4ª se complementa con actividad empresarial, el total se considera renta de 3ª | SUNAT Personas – Rentas de cuarta categoría | verificado |
| Vencimientos mensuales 2026 por último dígito de RUC | Anexo I, Resolución de Superintendencia 281-2022/SUNAT | verificado |
| Negocio que inicia a mitad de año: los límites anuales se comparan sin prorrateo y se agrega una proyección anualizada (estimación, no regla legal) | Criterio de diseño; no se halló regla de prorrateo | pendiente |
| Códigos de tributo para el pago | No verificados en fuente oficial; no se muestran | pendiente |

## Gestión mensual (migración 0006)
| Regla | Estado | Fuente |
|---|---|---|
| Cronograma de atraso de registros electrónicos 2026 | verificado | RS 281-2022/SUNAT, Anexo II (página SUNAT leída el 2026-12-04) |
| Libros por tramo (300 / 500 / 1,700 UIT) | parcial: el tramo >500 UIT tiene fuentes discrepantes | RS 234-2006 mod. RS 045-2017; SUNAT Emprender |
| Regularización anual 3ª (RMT 10%/29.5%; RG 29.5%) | parcial | DL 1269; art. 55 LIR |
| Bancarización S/ 2,000 | parcial | Ley 28194 |
| Detracción mínima S/ 700 (sin porcentajes) | parcial | RS 183-2004/SUNAT |
| Crédito fiscal hasta 12 meses | parcial | Ley 29215 |
| Retenciones/percepciones de IGV contra el IGV del mes | parcial | DL 940 / Ley 29173 |
| Formato de archivos SIRE | pendiente (solo muestras sintéticas) | Manuales SIRE de SUNAT |
