# Despliegue y cuotas

## Descubrimiento asistido sin IA por carga de página

El sitio y las rutas públicas no llaman a Gemini. Un workflow de GitHub Actions consulta el catálogo oficial Socrata los días 1 y 15 de cada mes; la base bloquea de forma atómica nuevas corridas durante 14 días y conserva un lease para evitar solapamientos. Se procesan hasta tres metadatos por ejecución. Se requieren las migraciones locales `0019_gemini_opportunity_discovery`, `DATABASE_URL` y `GEMINI_API_KEY` como secretos de GitHub Actions. El valor admite una clave individual o una lista delimitada por corchetes, con cada clave entre comillas simples y separada por comas. Para la lista, el trabajo usa solo la primera clave en toda la corrida; las demás no son fallback ni se usan para repartir solicitudes. La key no está configurada en los secretos de Vercel ni se debe agregar allí. No se debe rotar ni añadir sufijos a la variable para evitar cuotas.

El workflow no puede ejecutarse hasta que una persona con acceso autorizado configure esos secretos en **Settings → Secrets and variables → Actions**. Esta guía no configura secretos ni ejecuta migraciones remotas. La API puede bloquear el lote ante cuota, autenticación o timeout; cada candidato guarda su checkpoint antes de la llamada. En 429/cuota o error de autenticación, el lote se detiene sin probar otra clave. El límite temporal impide reintentos antes de 14 días.

La fuente actualmente permitida para Gemini es solo metadato público de Socrata en `datos.gov.co` con licencia reconocida, bajo cuatro consultas fijas, máximo cinco resultados por consulta, timeout, tamaño máximo, `User-Agent` y validadores `ETag`/`Last-Modified`. No se descargan páginas de convocatorias, filas de datasets, documentos ni datos personales. La cola `/fuentes/revision` muestra únicamente propuestas no verificadas y no escribe en el catálogo. Las fechas, edición, requisitos y cobertura ausentes quedan incompletos; todo resultado requiere comprobación humana contra la fuente directa. Esta lista de metadatos es una propuesta de descubrimiento, no un censo de las oportunidades de Colombia.

## Piloto público en Vercel

La versión pública actual usa `DATABASE_URL` como única variable de aplicación obligatoria para mostrar las convocatorias. Configúrala en el entorno de Vercel que vayas a probar. La portada y el asistente se generan durante la compilación. El directorio, las fichas y el calendario consultan Neon durante la navegación.

Para preparar una base Neon nueva, configura `DATABASE_URL` localmente, ejecuta `npm run db:migrate` y luego `npm run db:seed`. Si usas la base que ya contiene el catálogo, verifica primero su estado. La carga inicial agrega las ediciones faltantes, guarda las observaciones manuales oficiales si la migración 0017 está aplicada y deja las ediciones y observaciones existentes como están. Si los datos de una edición gestionada por el repositorio están obsoletos, `npm run db:seed -- --reconcile` actualiza solo esas ediciones mediante upsert y registra los cambios en el historial; no borra datos ni consulta fuentes. Verifica el destino y la autorización antes de usarlo. Las fechas de verificación corresponden a la revisión registrada de cada fuente. El workflow restringido de revisión manual requiere además las migraciones 0016 y 0018; esta tarea no las aplica en Neon ni ejecuta el workflow.

Para una prueba pública, revisa que la portada, el filtro de inscripciones abiertas, una ficha, el calendario y el asistente carguen correctamente. Usa los paneles de consumo de Vercel y Neon para evaluar la prueba.

### Verificación local antes del despliegue

1. Configura `DATABASE_URL` para la base que usará la aplicación. Si usas `DATABASE_URL_UNPOOLED`, comprueba en Neon que corresponde a la misma rama y base.
2. Ejecuta `npm run db:check:deploy`. Si ambas URL usan dominios de Neon, comprueba que coincidan el endpoint y la base, admitiendo el host con pool y el directo. Luego informa del registro de Drizzle y de la lectura del catálogo, historial de rondas y tablas de monitor/revisión 0016–0018, incluso si quedan migraciones pendientes. Termina con código 1 si alguna comprobación falla.
3. Si el registro indica migraciones pendientes, aplica `npm run db:migrate` a la base elegida y repite la comprobación. Si indica una ausencia anterior a la última migración registrada, revisa esa discrepancia antes de migrar.
4. Ejecuta `npm run build` y prueba el directorio, una ficha y el calendario con el entorno del despliegue.
5. Con la aplicación en ejecución, usa `npm run app:check -- http://localhost:3000` o pasa el origen público de Vercel. Comprueba el inicio, el directorio, el calendario, el asistente y la primera ficha enlazada por el directorio. El comando informa si el catálogo no ofrece fichas o si alguna ruta devuelve un aviso de datos indisponibles. Comprueba que la ficha muestre el enlace HTTPS a su fuente oficial. Usa la URL final del despliegue para evitar redirecciones.

Después de aplicar las migraciones de historial, ejecuta `npm run app:check -- http://localhost:3000 --require-history` para exigir también que esa ficha muestre la sección de historial público. Una sección sin versiones supera la comprobación.

Para comparar tiempos HTTP, ejecuta `npm run app:check -- http://localhost:3000 --samples=3` y usa el origen final de Vercel para una medición remota. Se permiten hasta cinco muestras secuenciales por ruta. Registra el commit y el origen de prueba, y compara la primera muestra y la mediana por separado porque las conexiones y la caché pueden calentarse durante la ejecución.

El diagnóstico también abre el directorio filtrado por «Abiertas o con cierre hoy». Comprueba que el filtro aparezca aplicado y que el directorio esté disponible, incluso cuando no haya convocatorias abiertas.

El comando de verificación es de solo lectura. Puedes ejecutar `npm run db:check:history -- --include-catalog` por separado aunque el registro de migraciones todavía tenga pendientes. Si las tablas del catálogo son legibles, usa la lectura pública de convocatorias para buscar un resultado publicado hasta hoy en Colombia, con su programa, entidad y fuente.

## Cuotas y operación prevista

Valores consultados el 25 de noviembre de 2026. Reconfirmar en la cuenta antes de activar sincronización y despliegue.

| Servicio | Cuotas y condiciones relevantes | Uso propuesto |
| --- | --- | --- |
| Vercel Hobby | Uso personal y no comercial. 1 millón de invocaciones, 4 horas de CPU activa y 100 GB de transferencia rápida. Cron como máximo diario, con precisión horaria | Web y cron alternativo para lotes breves |
| Neon Free | 1 GB de almacenamiento y 100 CU-h/mes por proyecto, hasta 2 CU de tamaño. La página y condiciones revisadas no muestran una restricción equivalente a la de Hobby; confirmar términos y límites de cuenta antes de producción | Un proyecto piloto con suspensión por inactividad |
| GitHub Actions | Runners estándar gratuitos en repositorios públicos. GitHub Free privado dispone de 2.000 minutos mensuales y 500 MB de artefactos. La programación puede retrasarse, requiere rama predeterminada y se deshabilita en repositorios públicos tras 60 días de inactividad | Script programado con ejecución manual de respaldo y presupuesto sin sobrecostos |

Referencias: [Vercel Hobby](https://vercel.com/docs/plans/hobby), [cron](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing), [Neon Free](https://neon.com/pricing), [términos de Neon](https://neon.com/platform-terms), [facturación de Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions), [programación de Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

La programación inicial conservadora usa MinVivienda una vez al mes y SUIT una vez por semana, fuera del inicio de hora. Cada trabajo tiene un timeout de 10 minutos y una concurrencia independiente por fuente; con hasta cinco lunes por mes, la cadencia programada queda limitada a unos 60 minutos de runner al mes, sin contar ejecuciones manuales. MinVivienda conserva su tope de tres páginas de 100 filas por ejecución y SUIT una página de hasta 100 filas. Mantener un solo programador activo durante el piloto y revisar la política de gastos de Actions antes de habilitarlo.

En F9 preparar entorno de prueba, migrar la base autorizada y conectar la rama de producción. Revisar seguridad, variables, navegación, procedencia, sincronización y recuperación, y registrar carga y resultado de pruebas. Fallback operativo: script manual idempotente. Alternativa de hosting a evaluar si Hobby no aplica: [Cloudflare Workers con OpenNext](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/) y [límites del plan gratuito](https://developers.cloudflare.com/workers/platform/limits/).
