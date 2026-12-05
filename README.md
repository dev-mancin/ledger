# Ledger

Orientación tributaria gratuita para **MYPES y personas naturales** en Perú: sugiere régimen (NRUS, RER, RMT, RG), calcula pagos mensuales, vigila límites, avisa vencimientos y cubre rentas 1ª–5ª. Roles: dueño y contador. La Clave SOL **nunca** se pide ni se guarda.

> **Estado del proyecto:** proyecto académico (nivel instituto). La web no muestra el estado de revisión; aquí se documenta. Ver [Estado de revisión](#estado-de-revisión).

## Cómo se ve
- Diseño minimalista con **modo claro y oscuro**, menú lateral (se despliega al pasar el cursor, se puede fijar; en móvil es un cajón), iconos SVG y animaciones suaves que respetan `prefers-reduced-motion`.
- **Demo guiada**: desde el acceso en modo local, «Ver demo guiada» carga un contribuyente de ejemplo con un tutorial de 11 pasos; al terminar se borra solo el ejemplo y empiezas con tus datos.
- **Panel** (`#/panel`): widgets que se reordenan arrastrando, cambian de ancho y se quitan a una bandeja; los gráficos se configuran desde una ventanita flotante.

## Arquitectura (todo gratuito)
- **Web estática** (JS puro con módulos ES, sin framework): `web/`.
- **Base de datos y cuentas**: Supabase (Postgres + Auth + RLS), plan gratuito.
- **Motor tributario** en JS puro (`web/js/engine`), compartido por navegador y pruebas. Reglas en `web/js/data/reglas-2026.json` (fuente única).
- **Modo local** (sin cuenta): datos solo en el navegador.

## Excel y CSV en Registros
En `#/registros`:
- **Plantilla de Excel**: una hoja «Registros» con los 12 meses del ejercicio, títulos legibles (p. ej. «Ventas netas (sin IGV)») y **solo las columnas que aplican a tu perfil**, más una hoja «Instrucciones» con el significado y un ejemplo de cada columna.
- **Importar** acepta `.xlsx` y `.csv` (con `,` o `;`). Reconoce los títulos legibles y los nombres técnicos antiguos; el mes puede ser `2026-03`, `03/2026` o una fecha de Excel. Ignora meses vacíos, avisa la fila exacta si hay un error y reemplaza los meses que ya existían. Máx. 2 MB y 600 filas.
- **Exportar a Excel / CSV** de los meses registrados.
- El `.xlsx` se genera y se lee en el navegador con código propio (`web/js/engine/xlsx.js`), sin librerías externas.

## Clasificación automática de rentas
El usuario declara **fuentes de ingreso** (por qué le pagan, qué documento se emite, monto y 1-2 preguntas si hay ambigüedad). `web/js/engine/clasificar.js` deduce la categoría 1ª-5ª, su base legal y su confianza; los casos ambiguos (4ª/3ª/5ª, habitualidad) se marcan para revisión de un contador.

## Categorías cubiertas
- **1ª** alquiler de predios y **2ª** capital (intereses, regalías, dividendos, alquiler de muebles, ganancia de capital): 20% de deducción y 6.25% sobre la renta neta (5% efectivo); dividendos 5% (art. 36 y 52-A LIR).
- **3ª** negocio: régimen sugerido, IGV y renta mensual, límites y alertas.
- **4ª y 5ª** trabajo: escala del art. 53 y suspensión de retenciones.
- **Resumen** (`#/resumen`), **Obligaciones** (`#/calendario`), **Caja e IGV** (`#/caja`), **Compras** (`#/compras`, validador de crédito fiscal e importador SIRE) e **Informe** (`#/informe`, imprimible).
- Sin calcular (pendiente de contador): exoneraciones por UIT en ganancias de capital, pérdidas de capital y créditos por retenciones.

## Desarrollo
```powershell
npm install
npm test            # motor, clasificador, Excel/CSV y aislamiento RLS (129 pruebas)
npm run serve       # http://localhost:5173
npm run build       # genera dist/ y revisa que no haya claves secretas
```

## Base de datos (proyecto Supabase `tributape`)
Migraciones en `supabase/migrations/`: `0001` esquema, RLS y MFA; `0002` semilla opcional de reglas; `0003` fuentes de ingreso; `0004` 2ª categoría; `0005` eliminar cuenta y latido; `0006` gestión tributaria. Para un proyecto nuevo, pega los SQL en el editor de Supabase en orden.

Ajustes de Auth: confirmación de correo, registros anónimos desactivados, contraseña ≥ 12 con mayúsculas/minúsculas/dígitos, TOTP habilitado.

## Seguridad
- Aislamiento por contribuyente con RLS en todas las tablas; verificación en dos pasos (TOTP) exigida en la base.
- **No existe ningún campo para la Clave SOL.** SUNAT es solo lectura/importación por archivo.
- Invitaciones a contadores: código de un solo uso, con vencimiento, revocables.
- CSP estricta (sin scripts ni estilos en línea) y HSTS, en `web/.htaccess` y `vercel.json`. Todo texto se pinta sin `innerHTML`.
- La clave `publishable` es pública por diseño. **Nunca** pongas la clave `secret`/`service_role` en la web.

## Operación
- **Mantener Supabase activo:** `.github/workflows/keepalive.yml` llama a `public.ping()` dos veces por semana (GitHub la desactiva tras 60 días sin actividad).
- **Ejercicio nuevo:** `node scripts/nuevo-ejercicio.mjs 2027` y `docs/actualizar-ejercicio.md`.
- **Cuenta:** desde `#/cuenta` se descargan los datos, se cambia la contraseña y se elimina la cuenta.
- **Reglas desde la base:** un administrador publica reglas desde `#/admin`; la app las valida y, si fallan, usa las del sitio. Para ser administrador: `insert into public.administradores (user_id) select id from auth.users where email = 'tu-correo';`

## Publicar
### Vercel
El repositorio trae `vercel.json` (cabeceras de seguridad, `npm run build`, salida `dist`).
1. En vercel.com: **Add New → Project** y elige `ledger` (tú autorizas GitHub).
2. **Environment Variables** (valores públicos): `SUPABASE_URL` = `https://<proyecto>.supabase.co` y `SUPABASE_PUBLISHABLE_KEY` = clave *publishable*.
3. Despliega; cada `git push` a `main` publica solo.
4. Supabase → Authentication → URL Configuration: pon la URL de Vercel como *Site URL* y en *Redirect URLs*.

### InfinityFree
`npm run build` y sube **todo** `dist/` (incluido `.htaccess`) a `htdocs`; luego el paso 4 de arriba. El plan gratuito de Supabase pausa el proyecto tras 7 días sin actividad y no incluye copias de seguridad: exporta tus datos periódicamente.

## Estado de revisión
Esta información es **solo del repositorio**; la web no la muestra.
- **Reglas tributarias:** todas las reglas que usa la app están reunidas en [`docs/Reglas-Ledger-2026.docx`](docs/Reglas-Ledger-2026.docx) (parámetros, regímenes, rentas, alertas, validador de compras, cronogramas, catálogo con norma y estado, y espacio para observaciones). Se regenera con `python scripts/generar-reglas-docx.py`. **Están pendientes de aprobación por un contador colegiado**; el documento está pensado para esa revisión. La plantilla de validación está en `docs/validacion-contador.md` y la matriz en `docs/matriz-reglas.md`.
- **Textos legales** (`#/legal`: privacidad, términos y Ley 29733): **en revisión legal**.
- Mientras tanto la web mantiene el aviso de «orientación referencial, no reemplaza a un contador».

## Antes de publicar al público
- [ ] Probar los flujos con cuenta real en Supabase (registro, correo, TOTP, recuperar contraseña, invitar contador, eliminar cuenta).
- [ ] Configurar *Site URL* / *Redirect URLs* y el correo (SMTP propio; el de prueba de Supabase está muy limitado).
- [ ] Aprobación del contador colegiado sobre `docs/Reglas-Ledger-2026.docx` (libros del tramo 500–1,700 UIT, bancarización, crédito fiscal, detracciones, regularización anual).
- [ ] Cierre de la revisión legal de `#/legal` (Ley 29733; la región de Supabase es EE. UU.).
- [ ] Probar el importador SIRE con un archivo real (solo se probó con muestras sintéticas).
- Pendiente a futuro: sincronización SIRE de solo lectura con credenciales API del propio usuario; códigos de tributo para pago (sin verificar, no se muestran).
