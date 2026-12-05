# Cómo cargar un ejercicio nuevo (ej. 2027)

Mientras no se carguen los archivos oficiales, la web usa los del último año **como referencia** y muestra un aviso.

1. `node scripts/nuevo-ejercicio.mjs 2027` crea `web/js/data/reglas-2027.json` como borrador y lo agrega a `ejercicios.json`.
2. En ese archivo, actualiza:
   - `uit` con el Decreto Supremo del MEF que fija la UIT 2027 (se publica en El Peruano, normalmente en diciembre).
   - Topes y tasas que cambien por norma (NRUS, RER, RMT, escalas, suspensión de retenciones, límites). Los topes en UIT se recalculan solos al cambiar `uit`; los topes en soles no.
   - `catalogo`: cambia cada regla a `verificado` solo cuando la compares con la norma. Mientras tanto queda `pendiente`.
3. Crea `web/js/data/cronograma-2027.json` con el mismo formato que `cronograma-2026.json`, copiando las fechas de la resolución de SUNAT que aprueba el cronograma 2027 (7 columnas: dígitos 0, 1, 2-3, 4-5, 6-7, 8-9 y Buenos Contribuyentes).
4. Un contador colegiado valida las reglas. Cambia `estado_global` y la `version` (quita "-borrador").
5. `npm test` y despliega.
