# Notificaciones push de anuncios (Firebase)

Cuando el administrador publica un anuncio en `#/admin → Anuncios`, todos los teléfonos con la app reciben una notificación.
Cómo funciona: la app se suscribe al tema `anuncios` de Firebase Cloud Messaging (FCM). Un *Database Webhook* de Supabase llama a la función
`enviar-anuncio` cada vez que se **inserta** un anuncio activo, y la función envía un mensaje al tema. No se guardan tokens de dispositivos.

Solo se envían anuncios **nuevos** y ya vigentes (no al editarlos ni los programados a futuro). Para pausar el envío, quita el webhook.

## Pasos (una sola vez)
1. **Firebase**: en <https://console.firebase.google.com> crea un proyecto → *Agregar app Android* con el paquete `pe.ledger.app` → descarga `google-services.json`
   y cópialo en `android/app/google-services.json` (está en `.gitignore`). Luego `npm run apk`: sin ese archivo la app compila, pero sin push.
2. **Cuenta de servicio**: Firebase → Configuración del proyecto → *Cuentas de servicio* → *Generar nueva clave privada* (JSON). Es un secreto: no lo subas a Git.
3. **Secretos y función** (con la CLI de Supabase vinculada al proyecto):
   ```powershell
   supabase secrets set FIREBASE_SERVICE_ACCOUNT="$(Get-Content -Raw ruta\a\clave.json)" WEBHOOK_SECRET=una-cadena-larga-al-azar
   supabase functions deploy enviar-anuncio --no-verify-jwt
   ```
4. **Webhook**: Supabase → Database → *Webhooks* → *Create*: tabla `public.anuncios`, evento **Insert**, tipo *Supabase Edge Functions* → `enviar-anuncio`,
   y agrega la cabecera `x-webhook-secret` con el mismo valor de `WEBHOOK_SECRET`.
5. Publica un anuncio de prueba desde `#/admin` y comprueba la notificación en el teléfono (Android 13+ pide permiso la primera vez).

Los dispositivos solo se suscriben al abrir la app con la versión que incluye este cambio (2.3 o superior).
