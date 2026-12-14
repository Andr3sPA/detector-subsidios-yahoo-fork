# Plan maestro · Detector de Subsidios Colombia

Propuesta para aprobación · 25 de noviembre de 2026

## Cola activa

Actualizada el 13 de diciembre de 2026. Base revisada `35460ce`, con el PR #136 integrado. Revisa [PROGRESS.md](PROGRESS.md) para conocer lo que cambió desde esa base.

| Orden | Estado | Tarea | Resultado verificable |
| --- | --- | --- | --- |
| 1 | Pendiente en producción | Comprobar el lote curado de ICETEX y Campo Milagro Sucre. | El flujo **Publicar catálogo curado** termina correctamente y las doce fichas esperadas pasan el chequeo público. Consulta el [procedimiento y la lista de fichas](docs/CATALOG_GROWTH.md#publicar-un-lote-curado). |
| 2 | Orientación preparada, edición en revisión | FINAGRO. Contrastar la Circular 140 con disponibilidad de recursos y destinos admitidos. | La guía explica el abono al crédito y el canal mediante intermediario. Para publicar la edición como abierta, registrar evidencia fechada de recursos y destinos admitidos, junto al límite por agotamiento. |
| 3 | En progreso | Completar el primer lote de nuevas oportunidades. | La revisión de los ocho enlaces iniciales de ICETEX terminó con siete fichas curadas y una edición cerrada. Sigue el lote rural. Registrar aperturas verificadas, cierres, duplicados y pendientes por fuente. |
| 4 | Pendiente | Hacer visibles los apoyos continuos de la guía desde el directorio. | Se pueden encontrar con filtros de tema y territorio y su disponibilidad se distingue de las inscripciones con fecha. |

Las lecturas de fuentes y las pruebas locales usan el entorno actual. La carga en producción requiere verificar la base de destino. Registra cualquier credencial nueva antes de integrarla y avisa al responsable del despliegue.

## Objetivo y alcance

Centralizar oportunidades públicas colombianas verificables y ayudar a cada persona a identificar coincidencias con requisitos oficiales. Empezar con fuentes nacionales y ampliar a Medellín y Antioquia. La experiencia pública será anónima, accesible, responsive, en español de Colombia y ligera para conexiones lentas.

El catálogo distinguirá subsidios no reembolsables, transferencias, becas, créditos, créditos condonables, descuentos, formación gratuita, convocatorias competitivas, beneficios sujetos a selección y programas permanentes. Las categorías abarcan vivienda, educación y becas, empleo, emprendimiento, agricultura y desarrollo rural, alimentación, transferencias, adultos mayores, juventud, familias, discapacidad, víctimas, formación tecnológica, cultura, deporte, conectividad, servicios públicos, financiamiento y programas municipales.

## Diseño propuesto

Una aplicación Next.js App Router con TypeScript estricto, React, Tailwind y componentes shadcn/ui según se necesiten. PostgreSQL en Neon, Drizzle para esquema y migraciones, Zod para contratos y formularios. Recolección TypeScript en el mismo repositorio mediante fetch y Cheerio. Playwright se reserva para E2E y para fuentes que lo requieran y admitan. Para PDF textual se evaluará pdfjs-dist con fixtures; documentos escaneados pasan a revisión. Extracción determinista mediante selectores, diccionarios, patrones y validaciones. Ninguna dependencia de IA de pago.

La cadena será fuente registrada → adaptador → normalización y evidencia → reconciliación y versión → repositorio de lectura → directorio, ficha, calendario, territorio y asistente. La sincronización será incremental y reanudable. Los cambios ambiguos quedan en revisión. Ver [arquitectura](docs/ARCHITECTURE.md), [modelo de datos](docs/DATABASE.md) e [inventario de fuentes](docs/DATA_SOURCES.md).

Entorno previsto: DATABASE_URL para persistencia, DATABASE_URL_UNPOOLED si las migraciones lo requieren, SOCRATA_APP_TOKEN opcional, CRON_SECRET solo para un endpoint programado y variables AUTH_* cuando se active administración. Ver [configuración](docs/ENVIRONMENT.md).

## Fases, dependencias y aceptación

Estados permitidos: PENDIENTE, EN PROGRESO, EN VALIDACIÓN, COMPLETADO y BLOQUEADO. Cada fila tiene un criterio observable.

| ID | Trabajo | Depende de | Estado | Criterio de aceptación |
| --- | --- | --- | --- | --- |
| F0.1 | Inspeccionar Git y presencia de archivos de entorno | — | COMPLETADO | Inventario y destino de publicación registrados en PROGRESS.md |
| F0.2 | Probar fuentes piloto, revisar reutilización y cuotas | F0.1 | COMPLETADO | Evidencia de acceso, límites y pendientes documentados |
| F0.3 | Elaborar plan, arquitectura, datos y traspaso | F0.2 | COMPLETADO | Documentos enlazados con criterios y dependencias |
| F0.4 | Aprobar plan maestro | F0.3 | COMPLETADO | Aprobación explícita del usuario |
| F0.5 | Publicar documentación | F0.3 | COMPLETADO | Documentación publicada en `Andr3sPA/detector_subsidios`; SHA de `main` verificado: `87ea7fe8b2ae461b52abd55d5510cff99ff79625` |
| F1.1 | Esqueleto Next.js, TS, Tailwind, lint, Vitest y Playwright | F0.4 | COMPLETADO | Lockfile, scripts, versiones compatibles y arranque reproducible |
| F1.2 | Configuración Neon/Drizzle y migración inicial | F1.1 | COMPLETADO | Migración en base de prueba y ejemplo de entorno sin secretos |
| F1.3 | Inicio, navegación y rutas públicas con estados vacíos | F1.1 | COMPLETADO | Esqueleto accesible en móvil, con rutas y E2E de navegación |
| F2.1 | Registro de fuentes, transporte y adaptadores nacionales | F1.2 | COMPLETADO | Dos fuentes nacionales admitidas: SUIT como referencia de trámites y MinVivienda S08 como evidencia histórica de subsidios, ambas con licencia y API verificadas |
| F2.2 | Ingesta, checkpoints, validación y evidencia | F2.1 | COMPLETADO | Datos reales trazables de SUIT y MinVivienda S08, reintentos acotados y repetición sin duplicados |
| F3.1 | Directorio y ficha | F2.2, F1.3 | COMPLETADO | Búsqueda, orden, paginación y filtros por nombre, entidad, categoría, tipo, población, territorio, estado y fechas. Fichas con procedencia y campos desconocidos visibles como «No publicado» |
| F4.1 | Requisitos estructurados y motor determinista | F3.1 | COMPLETADO | Casos positivos, negativos, omitidos y contradictorios con explicación por requisito |
| F4.2 | Asistente público | F4.1 | COMPLETADO | Progreso accesible, omisión de preguntas y resultados sin cuentas, almacenamiento ni trazas de respuestas; navegación móvil usable |
| F5.1 | Cambios, estados e historial público | F2.2, F3.1 | EN PROGRESO | Versiona cambios con evidencia. Un monitor mensual de metadatos para tres fuentes abiertas y licenciadas genera `needs_review` ante cambios técnicos, sin crear ediciones ni alterar estados. Las observaciones manuales oficiales por edición se guardan en un historial persistente e idempotente con fecha, nota y evidencia; el directorio muestra conteos por estado y separa aperturas, cierres recientes y todo el catálogo, advirtiendo que el estado por fechas no confirma operación de formularios. La migración 0017 y `npm run db:seed` son necesarios para poblar la base autorizada. Por defecto el seed conserva ediciones existentes; `npm run db:seed -- --reconcile` permite reconciliar explícitamente los snapshots curados y versionar los cambios. El descubridor Socrata local y acotado solo muestra metadatos licenciados como pistas de revisión y no ingiere ediciones. ICETEX 2027-1 y Prosperidad Social · entrega de telas 2025 continúan como snapshots manuales. La detección automática de nuevas ediciones y las transiciones automáticas siguen pendientes |
| F6.1 | Pilotos territoriales Medellín y Antioquia | F5.1 | PENDIENTE | Los códigos DIVIPOLA y las decisiones territoriales ya están documentados; el cierre depende de F5.1 y de una licencia verificable para materializar los códigos |
| F7.1 | Calendario, guías y páginas de territorio | F6.1, F3.1 | PENDIENTE | Fechas Colombia, vigencia confirmada diferenciada, pasos con evidencia y páginas solo donde haya datos |
| F7.2 | Verificación de enlaces oficiales y autorizados | F3.1 | COMPLETADO | Los 15 destinos públicos registrados se verifican; los enlaces no comprobados se advierten y no se siguen redirecciones |
| F8.1 | Programación, observabilidad y límites de gasto | F5.1 | PENDIENTE | Ejecución autónoma, aislamiento de errores, carga medida y recuperación por checkpoint |
| F8.2 | Administración y ejecución manual | F8.1 | EN PROGRESO | El workflow_dispatch restringido a usuarios con permiso de escritura permite cerrar señales `needs_review` sin cambios de catálogo o mantenerlas para seguimiento; registra decisión, nota y actor en historial y muestra el enlace desde la cola pública de solo lectura. Requiere las migraciones 0016 y 0018; no habilita escrituras públicas ni reemplaza la autenticación administrativa futura |
| F9.1 | Despliegue y verificación de producción | F7.1, F7.2, F8.2 | EN PROGRESO | El preflight local verifica el registro de Drizzle y las tablas/columnas/lectura de historiales `0007`–`0010` y de monitor, observaciones y auditoría `0016`–`0018`. Siguen pendientes la confirmación de cuotas/términos y la comprobación autorizada de aplicación y sincronización en producción |

F2.2 COMPLETADO dentro del alcance estricto de las dos fuentes admitidas: SUIT como referencia administrativa y MinVivienda S08 como histórico. Ambas tienen sincronización paginada reanudable, programación conservadora en GitHub Actions (SUIT semanal; MinVivienda mensual), límites por ejecución, reintentos acotados, checkpoints y persistencia idempotente con evidencia. Las candidatas S02-S07 quedan fuera de esta fase por revisión de términos/licencia; no significa integrar nuevos beneficios ni completar F5.1.

### Incremento F8.1 · descubrimiento asistido de metadatos y páginas oficiales

El workflow quincenal procesa metadatos licenciados de Socrata y dos páginas HTML públicas de Prosperidad Social que están fijadas por URL. Antes de leerlas comprueba `robots.txt`; las solicitudes son secuenciales, acotadas por tamaño y timeout, sin redirecciones, login ni formularios. Solo se conserva texto legible breve, hechos citados y el enlace; no se presume licencia ni se copia el artículo. Una compuerta en base de datos impide corridas Gemini separadas por menos de 14 días y evita concurrencia. Guarda checkpoints por candidato y ETag/Last-Modified por búsqueda Socrata. La clasificación distingue beneficios/subsidios de trámites, noticias y premios; las propuestas quedan en revisión humana y no confirman disponibilidad ni cambian el catálogo. La key requerida es `GEMINI_API_KEY` en los secretos de GitHub Actions, nunca Vercel. No se configuran secretos ni se aplican migraciones remotas como parte del incremento.

### Alcance de los recorridos

- Inicio con búsqueda, acceso al asistente, categorías, novedades, cierres próximos y explorador.
- Ficha con entidad, descripción, valor, cobertura, población, requisitos, documentos, fechas, estado, pasos, costos oficiales, contacto institucional, fuente, última verificación e historial.
- Asistente con rangos de edad e ingresos, territorio, empleo, educación, Sisbén opcional, intereses de vivienda, educación, emprendimiento y agricultura, y preguntas adicionales justificadas. Nunca solicita cédula, documentos, credenciales ni datos bancarios.
- Calendario con aperturas, cierres próximos, permanentes y fechas aún pendientes. Guías enlazan al canal oficial de inscripción.
- Administración con estado por fuente, última ejecución, errores, conteos, cambios, verificación pendiente y disparo manual. El trabajo programado funciona sin intervención administrativa.

## Pruebas y salida por fase

Después de cada tarea de código, ejecutar las pruebas relacionadas, ESLint y tipos. Al cerrar cada fase de implementación ejecutar npm run test, npm run lint, npm run typecheck, npm run build y los E2E aplicables. Una falla de build impide avanzar. En fase 0 validar enlaces internos, formato Git y resultados de sondas; todavía no existe paquete npm.

Vitest cubrirá extracción, normalización, clasificación, duplicados, diferencias, zona horaria y vencimientos, reglas, requisitos incompletos, territorios, validación, sincronización y fallos. Integración en Postgres aislado cubrirá migraciones, transacciones, concurrencia y reintentos. Playwright cubrirá búsqueda y filtros, detalle, omisiones y resultados del asistente, calendario, móvil y autorización. Las fixtures viven solo en pruebas.

## Riesgos y alternativas

| Riesgo | Tratamiento |
| --- | --- |
| Licencia o automatización incierta | Habilitar por fuente tras revisar política y licencia. Usar enlaces y metadatos permitidos o una fuente equivalente |
| HTML cambiante o caído | Detectar cambios de estructura, conservar última versión e indicar antigüedad |
| Fechas y reglas ambiguas | Conservar evidencia, distinguir publicación de vigencia y enviar conflictos a revisión |
| Duplicación o carreras | Llaves estables, huellas normalizadas, transacciones y exclusión por fuente |
| Agotamiento gratuito | Medir consumo, cachear lecturas, limitar lotes y pausar antes de exceder el presupuesto |
| Vercel Hobby incompatible con uso comercial | Evaluar Cloudflare Workers con OpenNext y sus límites o mantener el piloto local hasta una decisión autorizada |
| Dependencia de servicio externo | Postgres local para desarrollo; script TS ejecutable manualmente como alternativa de operación |

Ver [despliegue y cuotas](docs/DEPLOYMENT.md), [decisiones](DECISIONS.md) y [bloqueos](docs/KNOWN_ISSUES.md).

F5.1 tiene incrementos parciales: historial público e inmutable de versiones verificadas para fechas de apertura, fechas de cierre, publicación o actualización oficial y tipo de beneficio ya guardados en `program_rounds`, además de snapshots de cobertura, texto oficial de cupos o financiación y requisitos estructurados asociados a la fuente oficial. Las líneas base sin hora histórica dejan la verificación nula. Se añade historial idempotente para altas y cambios observados en los registros integrados de SUIT y MinVivienda; esos registros son trámites y asignaciones históricas, no ediciones de subsidio. Las fichas manuales ICETEX 2027-1, Fondo Emprender 168-2026 y Prosperidad Social · entrega de telas 2025 conservan hechos estructurados y citas oficiales. El detalle publica las observaciones manuales de estado por edición en orden cronológico inverso, cada una con su fecha y enlace de evidencia; son observaciones registradas en los datos versionados del proyecto, no una captura automática ni sustituyen el estado calculado a partir del cronograma. El monitor mensual de metadatos SODA solo genera `needs_review` para revisión humana y no modifica el catálogo. F5.1 sigue EN PROGRESO: la detección automática de ediciones y el versionado de transiciones explícitas respaldadas por evidencia siguen pendientes.

La evaluación institucional de Sapiencia S06 del 2 de diciembre de 2026 no habilita automatización: no hay evidencia suficiente de permiso/licencia para extracción, versionado y redistribución, ni de una cadencia real. No se implementa un adaptador Sapiencia ni se incorpora una nueva edición por esta fuente. Ver [decisión y evidencia](docs/DATA_SOURCES.md#evaluacion-de-automatizacion-sapiencia-s06--2-de-diciembre-de-2026); el siguiente paso seguro es solicitar términos escritos a Sapiencia.

El RSS oficial de Prosperidad Social responde HTTP 200 y robots.txt no lo bloquea; su lectura no encontró ventanas de postulación. La API WordPress ofrece publicaciones y páginas, no un tipo estructurado de convocatorias. Se mantiene la utilidad local única bajo demanda (`npm run sources:discover:prosperidad`), que no persiste resultados ni actualiza ediciones/estados. La entrega de telas 2025 se registra como excepción manual histórica, con ID CMS y enlaces oficiales a apertura y cierre. La página de Conocimiento enlaza lineamientos de derechos en SharePoint, no revisados; la ruta de términos devuelve 404 y la licencia sigue sin comprobarse. El snapshot no habilita nuevas altas ni consultas periódicas. Ver [evidencia, matriz y límites](docs/DATA_SOURCES.md#matriz-de-candidatos-prosperidad-social).

La Oferta Institucional del INDER de Datos.gov.co se conecta en F5.1 únicamente como registro de actividad en una tabla e historial separados. Su licencia CC BY-SA 4.0 está atribuida en los metadatos; su estado y fechas son los del proveedor y no representan convocatorias, inscripción disponible ni altas automáticas en `program_rounds`. El conector manual trabaja una página acotada y no se ejecutó contra una base real.
