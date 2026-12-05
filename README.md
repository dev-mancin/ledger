# Ledger

Orientación tributaria para **MYPES y personas naturales** en Perú: sugiere régimen (NRUS, RER, RMT, RG), calcula pagos mensuales, vigila límites, avisa vencimientos y cubre rentas 1ª–5ª. Roles: dueño y contador.

> **Estado: BORRADOR.** Las reglas deben validarse con un contador colegiado y los textos legales con un abogado antes de publicar. Ver `docs/`.

## Arquitectura (todo gratuito)
- **Web estática** (JS puro, sin build): `web/` → InfinityFree.
- **Base de datos y cuentas**: Supabase (Postgres + Auth + RLS), plan gratuito.
- **Motor tributario** en JS puro (`web/js/engine`), compartido por navegador y pruebas. Reglas en `web/js/data/reglas-2026.json` (fuente única).
- **Modo local** (sin cuenta): datos solo en el navegador, útil para probar.

## Clasificación automática de rentas
El usuario declara **fuentes de ingreso** (por qué le pagan, qué documento se emite, monto y 1-2 preguntas si hay ambigüedad). `web/js/engine/clasificar.js` deduce la categoría 1ª-5ª, su base legal y su confianza; los casos ambiguos (4ª/3ª/5ª, habitualidad) se marcan para revisión de un contador. Las rentas del perfil se derivan de las fuentes.

## Categorías cubiertas
- **1ª** alquiler de predios y **2ª** capital (intereses, regalías, dividendos, alquiler de muebles, ganancia de capital): 20% de deducción y 6.25% sobre la renta neta (5% efectivo); dividendos 5% (art. 36 y 52-A LIR, verificado en el texto publicado por SUNAT).
- **3ª** negocio: régimen sugerido, IGV y renta mensual, límites y alertas.
- **4ª y 5ª** trabajo: escala del art. 53 y suspensión de retenciones.
- **Resumen** (#/resumen): una tarjeta por categoría con ingresos e impuesto estimado.
- **Gestión mensual** (3ª): IGV con retenciones, percepciones y saldo a favor; **Obligaciones** (#/calendario: declaración y registros electrónicos por último dígito de RUC, estado presentada / sin movimiento / pagada, avisos a 5, 2 y 0 días y vencidas, recordatorios .ics, libros por tramo); **Caja e IGV** (#/caja: caja real vs. impuestos reservados, fondo de detracciones, regularización anual RMT/RG, inconsistencias); **Compras** (#/compras: validador de crédito fiscal e importador de archivos SIRE); **Informe** (#/informe: resumen mensual imprimible/CSV y gráficos).
- **Panel** (#/panel, pantalla de inicio): widgets que se reordenan arrastrando, cambian de ancho, se quitan a una bandeja y se vuelven a agregar (mismo comportamiento que el dashboard del ERP); gráficos configurables (barras, horizontales, líneas, circular). La distribución se guarda en el navegador, por contribuyente. Desde el acceso en modo local puedes cargar **datos de ejemplo** (ficticios).
- Sin calcular (pendiente de contador): exoneraciones por UIT en ganancias de capital, pérdidas de capital y créditos por retenciones.

## Operación
- **Mantener Supabase activo:** `.github/workflows/keepalive.yml` llama a `public.ping()` dos veces por semana. GitHub desactiva las tareas programadas de repositorios sin actividad por 60 días: haz un commit o ejecútala a mano (Actions → Run workflow).
- **Ejercicio nuevo:** `node scripts/nuevo-ejercicio.mjs 2027` y `docs/actualizar-ejercicio.md`. Mientras no estén las reglas oficiales, la web usa las del año anterior con un aviso y sin inventar el cronograma.
- **Cuenta:** desde `#/cuenta` el usuario descarga todos sus datos, cambia su contraseña y elimina su cuenta (función `eliminar_mi_cuenta`, con verificación en dos pasos).
- **Contraseña olvidada:** el enlace del correo vuelve a la web (flujo PKCE), pide el código de dos pasos y luego la contraseña nueva.

## Seguridad
- Aislamiento por contribuyente con RLS en todas las tablas; verificación en dos pasos (TOTP) obligatoria en la base de datos.
- **No existe ningún campo para la Clave SOL.** SUNAT es solo lectura/importación por archivo.
- Invitaciones a contadores: código de un solo uso, con vencimiento, revocables.
- Cabeceras CSP/HSTS en `web/.htaccess`. Todo texto se pinta con `textContent` (sin `innerHTML`).
- La clave `publishable` en `web/js/config.js` es pública por diseño. **Nunca** pongas la clave `secret`/`service_role` en la web.

## Desarrollo
```powershell
npm install
npm test            # motor + clasificador de rentas + aislamiento RLS (122 pruebas)
npm run serve       # http://localhost:5173
```

## Base de datos (ya aplicada al proyecto Supabase `tributape`)
Migraciones en `supabase/migrations/`: `0001` esquema, RLS y MFA; `0002` semilla opcional de reglas (la app lee las reglas del JSON); `0003` fuentes de ingreso; `0004` campos de 2ª categoría; `0005` eliminar cuenta y latido; `0006` gestión tributaria (obligaciones, detalle de compras, retenciones/percepciones/detracciones, saldo de caja, administradores que publican reglas). Para un proyecto nuevo: pega los SQL en el editor de Supabase, en orden.

Ajustes de Auth ya aplicados: confirmación de correo, registros anónimos desactivados, contraseña ≥ 12 con mayúsculas/minúsculas/dígitos, TOTP habilitado.

## Publicar en InfinityFree
1. Crea tu cuenta y un sitio en InfinityFree (lo haces tú).
2. `npm run build` → genera `dist/` y comprueba que no haya claves secretas ni archivos > 1 MB.
3. Sube **todo el contenido** de `dist/` (incluido `.htaccess`) a `htdocs` por FTP o el administrador de archivos.
4. En Supabase → Authentication → **URL Configuration**: pon como *Site URL* tu dominio `https://…` y agrégalo en *Redirect URLs*.
5. Límite conocido: el plan gratuito de Supabase pausa el proyecto tras 7 días sin actividad y no incluye copias de seguridad automáticas; exporta tus datos (CSV) periódicamente.

## Reglas desde la base de datos
Un administrador (usuario agregado a mano a la tabla `administradores`, con verificación en dos pasos) publica reglas y cronogramas desde #/admin. La app los valida (`web/js/data/validacion.js`) y, si pasan, reemplazan a los archivos del sitio del mismo año; si no pasan o no hay conexión, se usan los archivos del sitio. Para hacerte administrador: en el SQL editor de Supabase, `insert into public.administradores (user_id) select id from auth.users where email = 'tu-correo';`.

## Pendientes antes de uso real
- Verificar con un contador: libros del tramo de 500 a 1,700 UIT, bancarización, plazo de 12 meses del crédito fiscal, detracciones (Ledger no calcula porcentajes) y la regularización anual (no aplica ajustes tributarios ni participación de trabajadores).
- El importador SIRE reconoce columnas por nombre y solo se probó con muestras sintéticas: pruébalo con tu propio archivo.
- Los avisos 5/2/0 días aparecen dentro de la app; para avisos con la app cerrada se descarga el .ics (no hay correo ni notificaciones push).
- Validación contable de `docs/matriz-reglas.md` (plantilla en `docs/validacion-contador.md`).
- Revisión legal de `#/legal` (Ley 29733: la región de Supabase es EE. UU., flujo transfronterizo).
- Fase 2: sincronización SIRE de solo lectura con credenciales API que genera el propio usuario en SOL (la Clave SOL nunca se guarda).
- Códigos de tributo para pago: sin verificar, por eso no se muestran.


## Publicar en Vercel

El repositorio ya trae `vercel.json` (cabeceras de seguridad equivalentes a `.htaccess`, `npm run build`, salida `dist`).

1. En vercel.com: **Add New → Project** y elige el repositorio `ledger` (tú autorizas la conexión con GitHub).
2. En **Settings → Environment Variables** agrega (valores públicos, nunca la clave secret):
   - `SUPABASE_URL` = `https://<tu-proyecto>.supabase.co`
   - `SUPABASE_PUBLISHABLE_KEY` = la clave *publishable* de Supabase.
3. Despliega. Cada `git push` a `main` publica solo; cada rama genera una vista previa.
4. En Supabase → Authentication → URL Configuration, pon la URL de Vercel como *Site URL* y en *Redirect URLs*.

`config.js` y la librería de Supabase ya van en el repositorio (la clave publishable es pública por diseño). Si algún día los quitas de Git, el build los vuelve a crear desde las variables y `node_modules`; sin variables, la web sale solo con modo local.
