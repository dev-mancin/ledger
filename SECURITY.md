# Política de seguridad

Ledger es un **proyecto en prueba**. Agradecemos que reportes cualquier vulnerabilidad de forma responsable.

## Cómo reportar
- Usa **GitHub → Security → «Report a vulnerability»** (aviso privado) de este repositorio.
- Si no puedes, abre un issue **sin detalles técnicos** pidiendo un contacto privado. No publiques la explotación.
- Incluye: qué encontraste, los pasos para reproducirlo y qué impacto tiene.

Respondemos en la medida de lo posible (es un proyecto académico) y damos crédito a quien lo reporta si lo desea.

## Qué nos interesa especialmente
- Acceso a datos de otros usuarios (fallas de RLS o de funciones `SECURITY DEFINER`).
- Evasión de la verificación en dos pasos o de los permisos de administrador.
- XSS o saltos de la política CSP.
- Filtración de secretos.

## Reglas para probar
- Usa **solo tus propias cuentas y datos ficticios**. No accedas a datos de otras personas ni los modifiques.
- No hagas pruebas de denegación de servicio, fuerza bruta masiva ni spam de registro.
- No pruebes ingeniería social contra los autores o usuarios.

## Lo que ya es público por diseño
La URL del proyecto de Supabase y la clave *publishable* en `web/js/config.js` (la protección real es RLS y la verificación en dos pasos). Una clave `secret` o `service_role` **nunca** debe aparecer en el repositorio; si ves una, repórtala de inmediato.
