# Detector de Subsidios Colombia

Proyecto de catálogo público y asistente de compatibilidad para oportunidades gubernamentales en Colombia.

## Cómo retomar

1. Revisa `git status -sb` y `git remote -v`. Actualiza la referencia de `origin/main` y parte de esa base para el siguiente PR.
2. Lee [la cola activa de PLAN.md](PLAN.md#cola-activa) y el último registro de [PROGRESS.md](PROGRESS.md). Para trabajar con fuentes, consulta el [plan de ampliación del catálogo](docs/CATALOG_GROWTH.md).
3. Toma el primer pendiente que puedas avanzar y registra evidencia, pruebas, estado de publicación y próximo paso en [PROGRESS.md](PROGRESS.md). Actualiza la cola cuando cambie una prioridad.
4. Publica la rama de trabajo y abre un PR hacia `main`. Verifica el commit en GitHub y registra por separado la comprobación pública en Vercel.

La rama inicial es `main`.

## Desarrollo local

Requiere Node.js 20.19 o superior. Ejecuta `npm ci` y `npm run dev`, y abre http://localhost:3000. Las páginas iniciales funcionan con estados vacíos.

Para validar, ejecuta `npm run test`, `npm run lint`, `npm run typecheck` y `npm run build`. Instala Chromium con `npx playwright install chromium` y ejecuta `npm run test:e2e` con el build disponible. Playwright usa el puerto local 3187. Si está ocupado, define `PLAYWRIGHT_TEST_PORT` en la terminal de pruebas.

`npm run db:generate` genera migraciones a partir del esquema. `npm run db:migrate` aplica migraciones a la base configurada. Úsalo solo después de confirmar el destino y la autorización. Ver [entorno](docs/ENVIRONMENT.md).

Antes de desplegar, ejecuta `npm run db:check:history` con la conexión que usará la aplicación. El comando comprueba las tablas de historial `0007` a `0010` y las tablas de monitor, observaciones y auditoría `0016` a `0018`, sus columnas y el permiso de lectura. Termina con código 1 si falta alguno de ellos. La comprobación es de solo lectura.

`npm run db:check:migrations` compara las marcas de tiempo del repositorio con el registro de Drizzle. Usa la misma conexión que `db:migrate` y termina con código 1 si falta el registro o alguna migración local. Si falta una anterior a la última registrada, revisa el esquema antes de migrar: Drizzle avanza desde esa última marca. El diagnóstico consulta el registro sin modificarlo.

`npm run db:check:deploy` reúne ambas comprobaciones en el orden que describe la [guía de despliegue](docs/DEPLOYMENT.md#verificación-local-antes-del-despliegue).

Después de migrar una base Neon nueva, ejecuta `npm run db:seed` para cargar las ediciones verificadas que faltan y guardar las observaciones oficiales manuales. Para persistir esas observaciones también en una base existente, aplica primero la migración 0017 en un entorno autorizado y vuelve a ejecutar el seed. Por defecto, la carga conserva las ediciones existentes. Si una edición gestionada por el catálogo tiene datos obsoletos, `npm run db:seed -- --reconcile` reconcilia únicamente las ediciones curadas en el repositorio y versiona los cambios; no borra filas, no consulta fuentes ni deriva estados. Verifica el destino de la base antes de ejecutar cualquiera de los comandos.

Ejecuta `npm run sources:verify` para comprobar los destinos registrados en Fuentes oficiales y los enlaces de evidencia pública. El verificador usa hosts exactos, no sigue redirecciones, acepta HTML y solo acepta PDF cuando el registro lo declara. La interfaz muestra el dominio y advierte que no se confirma en tiempo real la disponibilidad ni las redirecciones. Las fechas de inscripción se comprueban con evidencia de cada convocatoria.

`npm run sources:discover:prosperidad` hace una sola lectura bajo demanda del RSS oficial de Prosperidad Social. Imprime enlaces oficiales, fecha editorial y una señal cautelosa para revisión manual; no muestra títulos ni extractos, no guarda resultados, no actualiza la base de datos ni el catálogo, y no infiere convocatorias abiertas. No requiere API key ni una dependencia nueva; ante HTTP 403 falla sin reintentos. La salida es efímera en la terminal y no debe publicarse como estado de elegibilidad o inscripción.

`npm run sources:discover:opportunities` consulta hasta diez búsquedas fijas, incluidas capital semilla, cofinanciación productiva, incentivo a la capitalización y alivio financiero agropecuario, de metadatos del catálogo Socrata, con un máximo de cinco resultados por búsqueda y un segundo entre solicitudes. No consulta filas, guarda candidatos ni crea ediciones; solo muestra fuentes `datos.gov.co` con licencia reconocida y sin indicadores obvios de PII. Revisa cada resultado manualmente antes de proponer un registro: los metadatos no prueban que haya una convocatoria abierta, fechas, requisitos o permiso para republicar sus detalles.

`npm run sources:discover:gemini` es un trabajo programado, no una función de las páginas: el sitio no consume IA al cargarse. GitHub Actions lo propone para los días 1 y 15 de cada mes; la base impone además un gate atómico de 14 días y evita ejecuciones concurrentes. Cada corrida procesa como máximo tres candidatos entre metadatos licenciados de Datos.gov.co y dos páginas HTML públicas de Prosperidad Social. Las páginas permitidas se consultan secuencialmente tras verificar `robots.txt`, con espera mínima de un segundo, timeout, tamaño máximo, sin redirecciones ni formularios; Gemini recibe texto legible acotado y citas, no el HTML completo. En esas páginas no se presume licencia: se conservan solo hechos estructurados, URL, fecha cuando la fuente la publica y fragmentos breves para revisión. La clasificación distingue subsidios/beneficios, servicios, noticias y premios; las fechas no bastan para afirmar que una postulación esté abierta. Las propuestas quedan en `/fuentes/revision`, nunca se publican como oportunidades verificadas ni cambian estados. Aplica las migraciones locales `0019_gemini_opportunity_discovery` a `0021_official_page_discovery` antes de habilitarlo y configura `GEMINI_API_KEY` junto con `DATABASE_URL` en GitHub Actions Secrets; la key admite un string individual o una lista delimitada por corchetes, con cada elemento entre comillas simples. Si se usa lista, solo se selecciona la primera clave por corrida; no hay rotación ni failover. No configures la key en Vercel. Consulta [fuentes](docs/DATA_SOURCES.md), [modelo de datos](docs/DATABASE.md) y [despliegue](docs/DEPLOYMENT.md).

`npm run sources:sync:minvivienda` sincroniza hasta tres páginas de 100 filas del dataset SODA de asignaciones históricas de MinVivienda por ejecución. Cada página se persiste y confirma antes de solicitar la siguiente; si alcanza el límite, la siguiente ejecución reanuda desde el último checkpoint confirmado. `npm run sources:sync:suit` procesa una página de hasta 100 filas por ejecución y también reanuda desde su checkpoint. Ambos requieren que estén aplicadas las migraciones 0012/0013 y 0014 (historial de altas y cambios confirmados) en la base elegida antes de iniciar la sincronización.

`npm run sources:sync:inder` procesa una página de hasta 100 ofertas de actividad del INDER por ejecución, con checkpoint e historial de cambios separado de beneficios, asignaciones y trámites. Requiere las migraciones 0011 y 0015 aplicadas. El estado y las fechas conservan los valores del proveedor; no indican inscripción abierta ni cupos disponibles. GitHub Actions programa esta observación el día 15 de cada mes a las 12:17 UTC (07:17 en Colombia); cada ejecución procesa una página y reanuda desde el checkpoint en la siguiente.

`npm run sources:monitor` revisa mensualmente los metadatos de tres datasets públicos aprobados. Guarda solo HTTP, fecha de consulta, validadores si existen y una huella SHA-256 de campos técnicos; un cambio genera `needs_review` para una persona y nunca altera el estado de una convocatoria. Requiere `DATABASE_URL` y la migración 0016 aplicada en la base elegida. No requiere token Socrata.

La vista `/fuentes/revision` muestra las señales técnicas pendientes y enlaza al dataset oficial correspondiente. Es pública y de solo lectura: no permite resolver señales ni cambiar el catálogo; la base debe tener aplicada la migración 0016.

GitHub Actions programa MinVivienda el día 1 de cada mes, INDER el día 15 a las 12:17 UTC y el monitor de fuentes a las 13:17 UTC; SUIT se consulta cada lunes a las 12:17 UTC (07:17 en Colombia). No hace barridos ilimitados. En **Settings → Secrets and variables → Actions**, configura `DATABASE_URL` como secreto y, si el límite anónimo de Socrata lo requiere, `SOCRATA_APP_TOKEN` como secreto opcional para sincronización. El workflow permite iniciar manualmente una fuente, el monitor por separado o todas las fuentes de sincronización desde `main`. Las credenciales se entregan solo al paso que las necesita y no se imprimen. Consulta [entorno](docs/ENVIRONMENT.md), [fuentes](docs/DATA_SOURCES.md) y [cuotas](docs/DEPLOYMENT.md).
