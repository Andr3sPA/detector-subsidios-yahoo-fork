# Entorno

| Variable | Uso previsto |
| --- | --- |
| DATABASE_URL | Cadena Neon con pool para consultas de aplicación e ingesta; secreto requerido por el workflow de GitHub Actions |
| DATABASE_URL_UNPOOLED | Cadena directa cuando la migración o su driver la necesite |
| SOCRATA_APP_TOKEN | Opcional si el límite anónimo resulta insuficiente |
| CRON_SECRET | Solo si un scheduler llama a un endpoint protegido |
| AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET | Solo cuando se habilite Auth.js con Google |
| ADMIN_ALLOWED_EMAILS | Lista de administradores si se adopta Google OAuth |

El repositorio incluye `.env.example` con los nombres previstos y valores vacíos. Copia los nombres que necesites a tu `.env` local, que Git ignora. Zod validará las variables en el servidor al activar cada integración. Para la sincronización programada, configura `DATABASE_URL` en **GitHub → Settings → Secrets and variables → Actions**; `SOCRATA_APP_TOKEN` es opcional y se usa solo cuando el límite anónimo lo requiere. No configures estos valores como variables visibles ni los copies al repositorio. El workflow no ejecuta migraciones: antes de habilitar cada tarea, la base elegida debe tener aplicadas sus migraciones (0012 para MinVivienda, 0013 para SUIT, 0014 para el historial de cambios observados, 0015 para INDER y 0016 para el monitor técnico). La migración 0017 y una nueva ejecución de `npm run db:seed` son necesarias para persistir las observaciones manuales de estado por edición. El flujo manual de revisión requiere también la migración 0018; usa el secreto `DATABASE_URL` ya previsto, no agrega variables de autenticación ni una ruta pública de escritura.

La fase 0 no requiere crear cuentas. En F1.2, el servicio previsto es [Neon](https://neon.com/pricing), para alojar Postgres. Crear un proyecto Free, abrir Connect y copiar la URL con pool a `DATABASE_URL` del `.env` local; obtener la URL directa únicamente si el flujo de migración la necesita. El plan publicado ofrece 1 GB y 100 CU-h/mes por proyecto. PostgreSQL local permite desarrollar sin cuenta. Las credenciales se ingresan directamente en el entorno de ejecución.

## Validación local del 25 de noviembre de 2026

- `DATABASE_URL` está configurada con pool y devolvió 1 para `SELECT 1` por la API HTTPS de Neon. La compatibilidad del driver de migraciones se verifica en F1.2.
- `DATABASE_URL_UNPOOLED` está vacía. Se solicitará antes de desplegar únicamente si el flujo de migración elegido exige conexión directa.
- Datos.gov.co usa Socrata. El histórico SUIT devolvió HTTP 200 y un registro sin token. `SOCRATA_APP_TOKEN` está vacía y es opcional para arrancar.
- `CRON_SECRET` está vacía. Solo se pedirá si se habilita un endpoint de sincronización.
- Las variables de Google OAuth y la lista de administradores están vacías. El MVP público arranca sin inicio de sesión. La autenticación del panel se decidirá cuando se implemente administración.

## Piloto público validado el 28 de noviembre de 2026

El build de producción local sirvió portada, directorio, ficha, calendario y asistente con `DATABASE_URL` como única variable del proyecto. En Vercel, configura esa variable con la conexión Neon de la base migrada y con datos. Las demás variables del ejemplo quedan para integraciones opcionales. Esta comprobación se realizó localmente con Neon y el despliegue en Vercel queda a cargo del usuario.
