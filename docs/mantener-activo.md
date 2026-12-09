# Que Supabase y GitHub no se apaguen

## Qué se apaga y cuándo
| Servicio | Qué pasa | Plazo |
|---|---|---|
| Supabase (plan gratuito) | El proyecto se **pausa** si no recibe actividad | 7 días |
| GitHub Actions | Los workflows **programados se desactivan** si el repositorio no tiene actividad | 60 días |

## Qué hace Ledger para evitarlo
El workflow `.github/workflows/keepalive.yml` corre todos los días a las 01:17 y 13:17 UTC (también se puede lanzar a mano: *Actions → Mantener Supabase y GitHub activos → Run workflow*):

1. **Latido a Supabase:** llama a `public.ping()` (devuelve `"ok"`), con hasta 4 intentos.
2. **Latido a Auth:** consulta `/auth/v1/settings`.
3. **Reinicia el plazo de GitHub:** vuelve a habilitar su propio workflow con la API de Actions.
4. **Días 1 y 15:** escribe un latido en la rama `latido` (no toca `main` ni dispara la publicación).

Si algo falla, GitHub envía un correo a quien editó por última vez ese archivo.

## Qué hacer si algo se apaga igual
- **Supabase pausado:** entra a https://supabase.com/dashboard → proyecto «tributape» → *Restore project*. Los datos se conservan.
- **Workflow desactivado:** en GitHub → *Actions* → el workflow → *Enable workflow*. Luego *Run workflow*.
- **Refuerzo opcional (fuera de GitHub):** crea un monitor gratuito (por ejemplo UptimeRobot o cron-job.org) que llame cada 12 horas a
  `POST https://oynlbkcmvtqttxhdiyiv.supabase.co/rest/v1/rpc/ping` con la cabecera `apikey` igual a la clave *publishable* de `web/js/config.js`. Así, aunque GitHub fallara, Supabase sigue activo.
