<p align="center">
  <img src="docs/banner.svg" alt="Ledger - Orientación tributaria para MYPES y personas naturales" width="100%">
</p>

<p align="center">
  <a href="https://ledger-ten-sigma.vercel.app"><img src="https://img.shields.io/badge/DEMO-ledger--ten--sigma.vercel.app-7d9be8?style=for-the-badge&labelColor=0a0b0d" alt="Demo"></a>
  <a href="https://ledger-ten-sigma.vercel.app/presentacion"><img src="https://img.shields.io/badge/PRESENTACI%C3%93N-Android%20%C2%B7%20iPhone-0a0b0d?style=for-the-badge&labelColor=0a0b0d&color=4fc3d9" alt="Presentación"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/JavaScript-0a0b0d?style=flat-square&logo=javascript&logoColor=7d9be8" alt="JavaScript">
  <img src="https://img.shields.io/badge/Supabase-0a0b0d?style=flat-square&logo=supabase&logoColor=7d9be8" alt="Supabase">
  <img src="https://img.shields.io/badge/PostgreSQL%20·%20RLS-0a0b0d?style=flat-square&logo=postgresql&logoColor=7d9be8" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Vercel-0a0b0d?style=flat-square&logo=vercel&logoColor=7d9be8" alt="Vercel">
  <img src="https://img.shields.io/badge/Pruebas-138%20✔-7d9be8?style=flat-square&labelColor=0a0b0d" alt="Pruebas">
  <a href="LICENSE"><img src="https://img.shields.io/badge/Licencia-AGPL--3.0-7d9be8?style=flat-square&labelColor=0a0b0d" alt="Licencia AGPL-3.0"></a>
  <img src="https://img.shields.io/badge/Proyecto-Instituto%20·%202026-7d9be8?style=flat-square&labelColor=0a0b0d" alt="Proyecto de instituto">
</p>

---

## Sobre el proyecto

**Ledger** es una aplicación web gratuita de orientación tributaria para **MYPES y personas naturales de Perú**. Reúne en un solo lugar lo que normalmente está disperso entre hojas de cálculo y portales: sugiere el régimen que conviene (NRUS, RER, RMT o RG), calcula los pagos mensuales, vigila los límites, avisa los vencimientos y cubre las rentas de 1ª a 5ª categoría, con roles de **dueño** y **contador**. La Clave SOL **nunca** se pide ni se guarda.

> Proyecto académico (nivel instituto), presentado como tesina de Desarrollo de Sistemas de Información y Contabilidad. Es una herramienta de orientación referencial; ver [Estado de revisión](#estado-de-revisión).

> ### ⚠️ Proyecto en prueba
> Ledger está en **fase de prueba**. Es un proyecto académico: las reglas tributarias aún no tienen la aprobación final de un contador colegiado y los textos legales están en revisión. **No lo uses para decidir ni presentar tus declaraciones reales**; verifica siempre en SUNAT o con un contador. Si lo pruebas, **usa datos ficticios**. Puede cambiar o reiniciarse sin aviso.

## Qué hace Ledger

Ledger responde cuatro preguntas del día a día de un negocio pequeño:

1. **¿En qué régimen me conviene estar?** Compara NRUS, RER, RMT y Régimen General con tus ingresos anuales y recomienda uno.
2. **¿Cuánto pago este mes?** Con tus ventas y compras estima el IGV y la renta del mes y del año, y muestra la **caja real**: lo que tienes menos lo que ya le debes a SUNAT.
3. **¿Cuándo vence cada declaración?** Calendario según el último dígito de tu RUC, con avisos a 5, 2 y 0 días. En la app de Android llegan como **notificaciones del teléfono**, incluso con la app cerrada.
4. **¿Me acerco a un límite?** Medidores con alertas al 70 %, 90 % y 100 % del tope de cada régimen.

Además: importación y exportación de **Excel/CSV** con plantilla, clasificación automática de rentas (1ª a 5ª categoría), compras con validador, compartir con tu **contador** por invitación (lectura o edición, revocable) y un panel de **administración** para publicar reglas, cronogramas y anuncios. **Nunca pide la Clave SOL.**

## Conoce a Qiu

**Qiu** es la mascota de Ledger: un gatito blanco con delineado azul cuyos ojos siguen el cursor (o el dedo). Aparece en la pantalla de acceso y te guía en la **demo** con un negocio ficticio, paso a paso, para que conozcas cada pantalla antes de usar tus datos. Está en la web y en la app de Android.

## Cómo probarlo

Hay tres formas, de la más rápida a la más completa. No necesitas instalar nada ni tener cuenta de Supabase.

| Opción | Qué haces | Qué obtienes |
|---|---|---|
| **1. Demo guiada** | Abre [ledger-ten-sigma.vercel.app](https://ledger-ten-sigma.vercel.app) y pulsa **«Ver demo guiada»** | Recorrido con un negocio ficticio («Bodega Ejemplo»). No crea cuenta y no envía nada: los datos quedan solo en tu navegador |
| **2. Modo local** | En la misma pantalla, **«Empezar con mis datos (modo local)»** | Usas la app con tus datos de prueba guardados solo en tu dispositivo. No se pueden compartir con un contador |
| **3. Cuenta** | **Crear cuenta** con tu correo, confirma el mensaje que llega y **activa la verificación en dos pasos** | Datos guardados en la nube, invitar a un contador, avisos y todas las funciones. Necesitas una app de autenticación (Google Authenticator, Authy, etc.) |

**Primeros pasos recomendados:** crea tu perfil (tipo de contribuyente, RUC ficticio, régimen) → registra uno o dos meses en **Registros** (o descarga la plantilla de Excel, llénala e impórtala) → mira el **Panel**, el **Resumen** y **Obligaciones**.

**En el teléfono**
- **Android:** descarga el APK desde la pantalla de acceso («Descargar la app») o desde la [página de presentación](https://ledger-ten-sigma.vercel.app/presentacion). Android pedirá permitir la instalación desde esa fuente.
- **iPhone:** abre la web en Safari → **Compartir** → **Añadir a pantalla de inicio**.

**Si algo falla o tienes una idea**, abre un *issue* en este repositorio. Para vulnerabilidades, lee [`SECURITY.md`](SECURITY.md) y **no** las publiques como issue.

### Para quien quiera correr su propia copia
Ledger es software libre (AGPL-3.0). Para tener tu propia instancia, sin tocar la nuestra: clona el repositorio, crea tu proyecto en Supabase, aplica `supabase/migrations/`, reemplaza en `web/js/config.js` (ver `config.example.js`) la URL y la clave *publishable* por las de **tu** proyecto, y sigue [Desarrollo](#desarrollo) y [Publicar](#publicar). Las cuentas de esta instancia de prueba y las de la tuya son independientes.

### El problema que resuelve

| Antes | Con Ledger |
|---|---|
| No saber en qué régimen conviene estar | Comparación anual de NRUS, RER, RMT y RG con recomendación |
| Enterarse tarde de que se superó un límite | Medidores con alertas al 70 %, 90 % y 100 % del tope |
| Olvidar vencimientos | Avisos a 5, 2 y 0 días según el último dígito del RUC |
| Datos en hojas sueltas | Registros mensuales con plantilla en Excel (tabla con formato), importación y exportación |
| Compartir todo con el contador | Acceso por invitación, con permiso de lectura o edición y revocable |
| No saber cuánto de la caja ya es de SUNAT | Caja real frente a impuestos reservados |

---

## Capturas

<table>
  <tr>
    <td width="50%"><b>Panel (modo oscuro)</b><br><img src="docs/capturas/panel-oscuro.png" alt="Panel en modo oscuro"></td>
    <td width="50%"><b>Panel (modo claro)</b><br><img src="docs/capturas/panel-claro.png" alt="Panel en modo claro"></td>
  </tr>
  <tr>
    <td><b>Resumen por categoría</b><br><img src="docs/capturas/resumen-claro.png" alt="Resumen por categoría de renta"></td>
    <td><b>Registros con Excel</b><br><img src="docs/capturas/registros-claro.png" alt="Registros mensuales con plantilla de Excel"></td>
  </tr>
  <tr>
    <td><b>Demo guiada por Qiu</b><br><img src="docs/capturas/demo-mascota-oscuro.png" alt="Demo guiada con Qiu y su viñeta"></td>
    <td><b>Panel de administración (widgets)</b><br><img src="docs/capturas/admin-oscuro.png" alt="Panel de administración con widgets y gráficos"></td>
  </tr>
  <tr>
    <td><b>Acceso (claro)</b><br><img src="docs/capturas/acceso-claro.png" alt="Pantalla de acceso en modo claro"></td>
    <td><b>Acceso (oscuro)</b><br><img src="docs/capturas/acceso-oscuro.png" alt="Pantalla de acceso en modo oscuro"></td>
  </tr>
</table>

---

## Funcionalidades

- **Panel** (`#/panel`): widgets que se reordenan arrastrando, cambian de ancho y se guardan; gráficos configurables desde una ventanita flotante.
- **Régimen y cálculo mensual** (3ª): elegibilidad, IGV con retenciones y percepciones, renta mensual y saldo a favor.
- **Rentas 1ª a 5ª**: clasificación automática de cada fuente de ingreso, con confianza y revisión sugerida en los casos ambiguos.
- **Obligaciones, caja y compras**: calendario por último dígito de RUC, caja frente a impuestos, validador de crédito fiscal e importación SIRE.
- **Excel con formato de tabla**: la plantilla de registros, la exportación de registros y el informe mensual se descargan como `.xlsx` con tablas reales de Excel (encabezado, filas alternadas, filtros, fila de totales con fórmulas, validación de celdas y hoja de instrucciones). La plantilla se puede volver a importar tal cual; también se aceptan `.csv`.
- **Demo guiada por Qiu**, la mascota de Ledger, de 11 pasos: un gatito blanco de ojos que siguen el cursor y delineado azul te enseña cada pantalla con viñetas, con un negocio ficticio, antes de usar tus datos (en la web y en la app).
- **Reglas por año** (2020 a hoy): al elegir un ejercicio, todo se calcula con las reglas de ese año; el administrador edita cada año por separado y crea el año nuevo sin redesplegar.
- **Anuncios** del administrador, visibles como avisos dentro de la app y en el acceso.
- **App para Android** (versión 3.3) descargable desde la web, con **avisos de vencimiento como notificaciones** (5 días, 2 días y el mismo día, a las 9:00, incluso con la app cerrada) y **anuncios del administrador como notificación push** con Firebase (ver `docs/notificaciones-push.md`), con el mismo diseño y detalles de desenfoque y vidrio muy puntuales.
- **Diseño**: minimalista con acento azul marino en toda la web, modo claro (con más color y sombras suaves) y oscuro, barra de navegación, diálogos y avisos con vidrio líquido con refracción real (filtro SVG en `web/js/vidrio.js`, solo en Chromium y WebView de Android; en otros navegadores queda el desenfoque simple), menú lateral fijable, tarjetas del panel de igual altura por fila y etiquetas separadas del texto, iconos SVG, desenfoque y vidrio solo en detalles pequeños, y animaciones suaves que respetan `prefers-reduced-motion`.
- **Panel de administración** (`#/admin`): panel editable con widgets y gráficos (arrastrar, ocultar, restablecer), usuarios, reglas y cronogramas por año, anuncios y bitácora (ver más abajo).

### Roles

| Permiso | Administrador | Dueño | Contador |
|---|:---:|:---:|:---:|
| Ver y editar sus contribuyentes | — | ✔ | según permiso |
| Invitar y revocar contadores | — | ✔ | — |
| Ver quién se registró (correo, fechas y estado) | ✔ | — | — |
| Dar o quitar el rol de administrador | ✔ | — | — |
| Bloquear o eliminar usuarios | ✔ | — | — |
| Publicar, editar y borrar reglas y cronogramas | ✔ | — | — |
| Ver la bitácora de administración | ✔ | — | — |

### Panel de administración

Solo para administradores con verificación en dos pasos. Todo pasa por funciones SQL que lo comprueban en la base (no en el navegador) y cada acción queda en una bitácora que no se puede editar.

| Pestaña | Qué permite |
|---|---|
| Panel | Widgets reordenables como en el panel de usuario, con gráficos (altas por mes, usuarios por estado) y solo conteos de la plataforma (usuarios, reglas, cronogramas…), sin datos de nadie |
| Usuarios | Buscar por correo, ver alta, último acceso y estado; dar o quitar administrador, bloquear, desbloquear y eliminar |
| Reglas | Editor por secciones (General, Régimen 3ª, 1ª·4ª·5ª, 2ª Capital, Caja e IGV·Compras, Alertas, Normas): se cambian UIT, tasas, escalas y plazos; muestra los cambios, valida y publica. Cada año (2020 a hoy) tiene sus propias reglas y se edita por separado; «Crear un año nuevo» copia el año anterior para actualizarlo. Rige para todos en ~1 minuto, sin redesplegar. JSON avanzado disponible |
| Cronogramas | Tabla de 12 periodos × 7 fechas por año, validada antes de publicar. «Crear un año nuevo» copia el más reciente corriendo las fechas, para corregirlas con las oficiales |
| Anuncios | Avisos con tipo y fechas que los usuarios ven dentro de la app y en el acceso (pueden ocultarlos) |
| Bitácora | Historial de las acciones de los administradores |
| Mi acceso | Cambiar contraseña y cerrar sesión |

Privacidad: el administrador **gestiona la plataforma, no usa el servicio**. No puede crear perfiles tributarios (si quiere usar Ledger, se crea otra cuenta), solo ve las pantallas de Administración y Cuenta, y de cada usuario solo conoce el correo, las fechas y el estado; nunca nombres de contribuyentes, montos ni accesos entre personas. Esto se aplica también en la base de datos (migración `0008`).

Reglas de seguridad: nadie puede quitarse el rol de administrador, bloquearse ni eliminarse a sí mismo; no se elimina a un administrador sin quitarle antes el rol; el dueño siempre conserva su acceso de edición.

## Excel y CSV
En `#/registros` e `#/informe`:
- **Plantilla de Excel**: hoja «Registros» con banner y nota, los 12 meses del ejercicio como **tabla de Excel** (encabezado azul, filas alternadas, filtros, fila «Total» con `SUBTOTAL`), títulos legibles (p. ej. «Ventas netas (sin IGV)») y **solo las columnas que aplican a tu perfil**. Cada celda de monto avisa qué escribir y solo admite números ≥ 0. La hoja «Instrucciones» trae los pasos y una tabla de qué va en cada columna, con ejemplo.
- **Importar** acepta `.xlsx` y `.csv` (con `,` o `;`). Detecta la fila de encabezados aunque haya títulos encima, reconoce los títulos legibles y los nombres técnicos antiguos e ignora la fila «Total»; el mes puede ser `2026-03`, `03/2026` o una fecha de Excel. Ignora meses vacíos, avisa la fila exacta si hay un error y reemplaza los meses que ya existían. Máx. 2 MB y 600 filas.
- **Exportar** los meses registrados a Excel (mismo formato de tabla) o CSV, y **descargar el informe mensual** en Excel o CSV.
- Los `.xlsx` se generan y leen en el navegador con código propio (`web/js/engine/xlsx.js`: tablas, estilos, validaciones, paneles inmovilizados y propiedades del documento), sin librerías externas.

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
npm test            # motor, clasificador, Excel/CSV y aislamiento RLS (138 pruebas)
npm run serve       # http://localhost:5173
npm run build       # genera dist/ y revisa que no haya claves secretas
```

## Base de datos (proyecto Supabase `tributape`)
Migraciones en `supabase/migrations/`: `0001` esquema, RLS y MFA; `0002` semilla opcional de reglas; `0003` fuentes de ingreso; `0004` 2ª categoría; `0005` eliminar cuenta y latido; `0006` gestión tributaria; `0007` panel de administración (funciones `admin_*` y bitácora); `0008` el administrador no ve datos de contribuyentes ni crea perfiles. Para un proyecto nuevo, pega los SQL en el editor de Supabase en orden. `0009` anuncios del administrador.

Ajustes de Auth: confirmación de correo, registros anónimos desactivados, contraseña ≥ 12 con mayúsculas/minúsculas/dígitos, TOTP habilitado.

## Seguridad
- **Política de la base de datos: todo cerrado por defecto.** Se retiran todos los permisos a `anon` y `authenticated` y solo se otorgan los necesarios; cada tabla tiene RLS. Un visitante sin sesión solo puede leer los anuncios activos (comprobado contra el proyecto real: el resto responde «permission denied»). Las funciones `SECURITY DEFINER` fijan `search_path = ''`.
- La función del servidor que envía notificaciones rechaza toda llamada sin el secreto del webhook.
- Los secretos (cuenta de servicio de Firebase, secreto del webhook, clave de firma de Android, `google-services.json`) **no están en el repositorio**.
- Para reportar una vulnerabilidad: [`SECURITY.md`](SECURITY.md).
- Aislamiento por contribuyente con RLS en todas las tablas; verificación en dos pasos (TOTP) exigida en la base.
- **No existe ningún campo para la Clave SOL.** SUNAT es solo lectura/importación por archivo.
- Invitaciones a contadores: código de un solo uso, con vencimiento, revocables.
- CSP estricta (sin scripts ni estilos en línea) y HSTS, en `web/.htaccess` y `vercel.json`. Todo texto se pinta sin `innerHTML`.
- La clave `publishable` es pública por diseño. **Nunca** pongas la clave `secret`/`service_role` en la web.

## Operación
- **Que Supabase y GitHub no se apaguen:** `.github/workflows/keepalive.yml` se ejecuta **dos veces al día**: hace un latido a `public.ping()` y a Auth con reintentos (Supabase pausa los proyectos gratuitos tras 7 días sin uso), vuelve a habilitar su propio workflow (GitHub desactiva los programados tras 60 días sin actividad) y los días 1 y 15 deja un latido en la rama `latido`. Si falla, GitHub avisa por correo. Detalle en [`docs/mantener-activo.md`](docs/mantener-activo.md).
- **Ejercicio nuevo:** `node scripts/nuevo-ejercicio.mjs 2027` y `docs/actualizar-ejercicio.md`.
- **Cuenta:** desde `#/cuenta` se descargan los datos, se cambia la contraseña y se elimina la cuenta.
- **Administradores:** el primero se agrega a mano en el editor SQL de Supabase: `insert into public.administradores (user_id) select id from auth.users where email = 'tu-correo';`. Desde `#/admin` ese administrador da el rol a otros, publica reglas (la app las valida y, si fallan, usa las del sitio) y revisa la bitácora.

## Publicar
### Vercel
El repositorio trae `vercel.json` (cabeceras de seguridad, `npm run build`, salida `dist`).
1. En vercel.com: **Add New → Project** y elige `ledger` (tú autorizas GitHub).
2. **Environment Variables** (valores públicos): `SUPABASE_URL` = `https://<proyecto>.supabase.co` y `SUPABASE_PUBLISHABLE_KEY` = clave *publishable*.
3. Despliega; cada `git push` a `main` publica solo. Vercel (plan Hobby) bloquea el despliegue si el correo del commit no corresponde a tu cuenta de GitHub: usa tu correo de GitHub o el `ID+usuario@users.noreply.github.com` en `git config user.email`.
4. Supabase → Authentication → URL Configuration: pon la URL de Vercel como *Site URL* y en *Redirect URLs*.

### InfinityFree
`npm run build` y sube **todo** `dist/` (incluido `.htaccess`) a `htdocs`; luego el paso 4 de arriba. El plan gratuito de Supabase pausa el proyecto tras 7 días sin actividad y no incluye copias de seguridad: exporta tus datos periódicamente.

## Estado de revisión
Esta información es **solo del repositorio**; la web no la muestra.
- **Reglas tributarias:** todas las reglas que usa la app están reunidas en [`docs/Reglas-Ledger-2026.docx`](docs/Reglas-Ledger-2026.docx) (parámetros, regímenes, rentas, alertas, validador de compras, cronogramas, catálogo con norma y estado, y espacio para observaciones). Se regenera con `python scripts/generar-reglas-docx.py`. **Están pendientes de aprobación por un contador colegiado**; el documento está pensado para esa revisión. La plantilla de validación está en `docs/validacion-contador.md` y la matriz en `docs/matriz-reglas.md`.
- **Textos legales** (`#/legal`: privacidad, términos y Ley 29733): **en revisión legal**.
- Mientras tanto la web mantiene el aviso de «orientación referencial, no reemplaza a un contador».

## Pendientes antes de un lanzamiento definitivo
El repositorio es público y la web está **en prueba**; esto es lo que falta para dejar de llamarla así:
- [x] *Site URL* y *Redirect URLs* de Supabase apuntan a la URL de Vercel; registro e ingreso comprobados.
- [ ] Probar el resto de flujos con cuenta real (TOTP, recuperar contraseña, invitar contador, eliminar cuenta, panel de administración).
- [ ] Correo propio (SMTP): el de prueba de Supabase tiene un límite muy bajo de envíos.
- [ ] Aprobación del contador colegiado sobre `docs/Reglas-Ledger-2026.docx` (libros del tramo 500–1,700 UIT, bancarización, crédito fiscal, detracciones, regularización anual).
- [ ] Cierre de la revisión legal de `#/legal` (Ley 29733; la región de Supabase es EE. UU.).
- [ ] Probar el importador SIRE con un archivo real (solo se probó con muestras sintéticas).
- Pendiente a futuro: sincronización SIRE de solo lectura con credenciales API del propio usuario; códigos de tributo para pago (sin verificar, no se muestran).
- **Foto de perfil** (Mi cuenta): se reduce en el dispositivo a una miniatura de 96 px (sin guardar el original ni sus metadatos). Con cuenta se guarda en los datos de la cuenta y se ve en la web y en la app; en modo local, solo en el navegador. Solo la ve su dueño.
- Perfil: «Cómo completar los datos del RUC» ofrece **Mis datos** (manual) o **Asistente de RUC**, que valida el número con el algoritmo oficial (módulo 11) y deduce el tipo y el último dígito, sin consultar a SUNAT. La consulta directa al padrón de SUNAT (archivo de ~400 MB) queda como opción futura desactivada.

## Reglas por año

`web/js/data/reglas-AAAA.json` existe para 2020–2026 y el selector de ejercicio usa las reglas del año elegido. Los de 2020–2025 los genera `node scripts/generar-reglas-anuales.mjs` a partir de la estructura 2026: cambian la UIT (con su decreto supremo), la vigencia y los topes expresados en UIT; **el resto de parámetros se copia del 2026 y está por verificar año por año**. Los cronogramas de SUNAT solo se incluyen para 2026: en otros años la app usa uno provisional y no calcula vencimientos con él hasta que el administrador cargue el oficial.

## App para Android

Proyecto de Android Studio en `android/` (paquete `pe.ledger.app`, Android 10+). Lleva **toda la web dentro de la app** (archivos empaquetados, mismo diseño y mismas pantallas) y añade lo nativo: pantalla de carga con desenfoque, barras del sistema que siguen el tema claro/oscuro, notificaciones locales de vencimiento (piden permiso la primera vez y se reprograman al reiniciar el teléfono), guardado de Excel/CSV/calendarios en «Descargas», selector de archivos para importar y botón atrás. Las cuentas y datos siguen en Supabase; el modo local funciona sin conexión.

- **Compilar y publicar el APK:** `npm run apk` empaqueta la web, compila con Gradle (usa el JDK de Android Studio) y deja `web/descargas/ledger.apk` y `version.json` (versión, tamaño y SHA-256). La web ofrece la descarga en la pantalla de acceso («Descargar la app»).
- **Firma:** el APK se firma con `android/keystore/ledger.jks`, descrito en `android/keystore.properties`. Ambos están **fuera de Git**: guárdalos en un lugar seguro; sin ellos no se pueden publicar actualizaciones que se instalen sobre la versión anterior.
- **Abrir en Android Studio:** abre la carpeta `android/`. Antes ejecuta `npm run apk` una vez para generar `app/src/main/assets/web/` (no se versiona).
- **Seguridad:** la app solo carga su contenido empaquetado desde un origen https virtual, con la misma política CSP del sitio; los enlaces externos se abren en el navegador; no permite acceso a archivos locales ni tráfico sin cifrar.

## Licencia

Ledger es software libre bajo la **GNU Affero General Public License v3.0** (`AGPL-3.0-only`); el texto completo está en [`LICENSE`](LICENSE).

Copyright © 2026 María Fernanda Cáceres Placencia y Edoardo Mancin Rafael.

- Puedes usar, estudiar, modificar y compartir el código.
- Si distribuyes una versión modificada **o la ofreces como servicio en línea** (web o app que se conecta a un servidor), debes publicar su código fuente completo bajo la misma licencia.
- El programa se ofrece **sin garantía** y es una herramienta de orientación, no asesoría tributaria.
- La app y la web muestran este aviso (pie de página, acceso y `#/legal`) y enlazan al código fuente.
- Aportes de terceros: antes de aceptar código externo se pedirá una cesión de derechos, para que los autores puedan mantener el control de la licencia. Detalles en [`docs/licencia.md`](docs/licencia.md).
- Componentes de terceros: la fuente Geist conserva su propia licencia (`web/fonts/LICENSE-Geist.txt`) y el cliente de Supabase usa su licencia permisiva.
