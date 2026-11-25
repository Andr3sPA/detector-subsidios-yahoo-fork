# Entorno

| Variable | Uso previsto |
| --- | --- |
| DATABASE_URL | Cadena Neon con pool para consultas de aplicación e ingesta |
| DATABASE_URL_UNPOOLED | Cadena directa cuando la migración o su driver la necesite |
| SOCRATA_APP_TOKEN | Opcional si el límite anónimo resulta insuficiente |
| CRON_SECRET | Solo si un scheduler llama a un endpoint protegido |
| AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET | Solo cuando se habilite Auth.js con Google |
| ADMIN_ALLOWED_EMAILS | Lista de administradores si se adopta Google OAuth |

El repositorio incluye `.env.example` con los nombres previstos y valores vacíos. Copia los nombres que necesites a tu `.env` local, que Git ignora. Zod validará las variables en el servidor al activar cada integración. Los secretos de producción viven en Vercel o GitHub Actions según quién los consuma.

La fase 0 no requiere crear cuentas. En F1.2, el servicio previsto es [Neon](https://neon.com/pricing), para alojar Postgres. Crear un proyecto Free, abrir Connect y copiar la URL con pool a `DATABASE_URL` del `.env` local; obtener la URL directa únicamente si el flujo de migración la necesita. El plan publicado ofrece 1 GB y 100 CU-h/mes por proyecto. PostgreSQL local permite desarrollar sin cuenta. Las credenciales se ingresan directamente en el entorno de ejecución.
