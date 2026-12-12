# Modelo preliminar de datos

## Medir lecturas del catálogo en Neon

Desde el repositorio puedes usar `npm run --silent db:stats:rounds` para obtener una captura en JSON con la conexión `DATABASE_URL` de la aplicación. El comando abre una transacción de solo lectura y devuelve los contadores como cadenas decimales para conservar su precisión. También puedes ejecutar el SQL a continuación desde una consola de PostgreSQL.

Toma una captura al inicio y otra al final de una ventana de tráfico normal, en la misma base y con el mismo rol. Guarda las salidas JSON en dos archivos UTF-8 y ejecuta `npm run --silent db:stats:compare -- inicial.json final.json` para obtener la duración y los deltas. El comando compara archivos locales y requiere que ambos provengan de la misma base. Cada captura se hace por separado para evitar reutilizar estadísticas de una transacción anterior.

Las capturas nuevas incluyen una huella del servidor, puerto, base y rol configurados. La huella excluye la contraseña y los parámetros de conexión. El comparador rechaza huellas distintas y mezclas de formatos. Si ambos archivos son anteriores a este cambio, el comparador avisa que debes confirmar su origen manualmente.

```sql
SELECT clock_timestamp() AS captured_at,
       pg_postmaster_start_time() AS server_started_at,
       d.stats_reset,
       t.seq_scan,
       t.idx_scan,
       io.heap_blks_read,
       io.heap_blks_hit
FROM pg_stat_user_tables AS t
JOIN pg_statio_user_tables AS io USING (relid)
JOIN pg_stat_database AS d ON d.datname = current_database()
WHERE t.relid = 'public.program_rounds'::regclass;
```

Si cambia el inicio del servidor o la fecha de reinicio de estadísticas, o si un contador disminuye, vuelve a tomar la muestra inicial. La comparación también queda invalidada si sabes que se reiniciaron las estadísticas de la tabla durante la ventana.

Estos contadores incluyen todo acceso a `program_rounds`, como directorio, calendario, fichas y tareas de mantenimiento. Miden escaneos y actividad del búfer de la tabla, por lo que no permiten atribuir consultas a una ruta. Para atribuirlas por sentencia, comprueba si `pg_stat_statements` está habilitada y si el rol puede ver las consultas de la aplicación. [Estadísticas de PostgreSQL](https://www.postgresql.org/docs/18/monitoring-stats.html) · [Estadísticas por sentencia](https://www.postgresql.org/docs/18/pgstatstatements.html).

## Descubrimiento asistido de metadatos · migración 0019

`opportunity_discovery_state` guarda la última hora de inicio, el lease activo y un resultado/código acotado. La adquisición es una única escritura condicional: permite una corrida solo si pasaron 14 días y no hay lease vigente. `opportunity_discovery_items` persiste cada metadato mínimo antes de la llamada al modelo y guarda después la salida JSON validada, estado y hora de checkpoint. La clave SHA-256 deduplica la misma URL y huella de metadatos; un índice parcial evita repetir una URL/edición ya identificada. `opportunity_discovery_search_cache` conserva solo ETag/Last-Modified por consulta fija. No se guardan cuerpos de página ni filas de datasets.

Los resultados son propuestas en `needs_review` separadas de `program_rounds`; incluso una propuesta con campos completos permanece sin verificar y no puede actualizar el catálogo o estado de una edición. Un error de cuota/auth detiene el lote y guarda `blocked_quota`; checkpoints previos permiten reanudar los ítems pendientes después de la próxima ventana de 14 días. `/fuentes/revision` es de solo lectura. Aplicar 0019 requiere autorización local del destino; no se aplica en producción como parte de esta tarea.

| Entidades | Propósito y restricciones |
| --- | --- |
| government_entities, data_sources | Entidad responsable y configuración por fuente, licencia, cadencia, estado, última verificación |
| programs, program_rounds | Programa estable y edición opcional con fechas, precisión, zona horaria, estado y evidencia |
| categories, program_categories | Clasificación temática múltiple; tipo de beneficio separado |
| departments, municipalities, program_locations | Códigos oficiales únicos, FK municipio–departamento y cobertura nacional explícita |
| program_sources | Identificadores externos únicos por fuente, referencias canónicas, procedencia y confianza |
| program_versions, source_record_versions | Historial inmutable de ediciones y de registros externos, con evidencia y diferencias observables |
| inder_offer_records, inder_offer_versions | Oferta de actividad INDER y su historial propio, aislados de trámites, asignaciones y ediciones de beneficios |
| program_requirements | Reglas versionadas, obligatoriedad, evidencia, revisión y parámetros tipados |
| program_documents, program_application_steps | Documentos y pasos ordenados con referencia, costos y contacto cuando estén publicados |
| sync_jobs, sync_checkpoints | Estado del intento, código de error seguro y offset confirmado por fuente |

Usar PK y FK tipadas, claves únicas por fuente e identificador externo, índices por localidad, tipo, categoría, estado y fechas, e índice de texto en español tras medir consultas. Crear versiones al cambiar la huella normalizada; registrar verificaciones repetidas sin duplicar contenido. Hacer upserts y avance de checkpoint en transacción con exclusión por fuente. Mantener evidencias acotadas, retención de bitácoras operativas y métricas de espacio. Separar permisos de migración y operación cuando sea viable. Incorporar tablas de administración solo si Auth.js o la auditoría las requieren.

## Primera migración

La migración inicial de Drizzle crea el núcleo de catálogo con entidades, fuentes, programas y sus referencias. El SQL se ejecutó en Postgres aislado (PGlite) y se comprobaron las cuatro tablas. Neon se verificó previamente con una consulta de solo lectura. Las migraciones sobre la instancia configurada requieren confirmar su destino.

## Ediciones de convocatorias

La tabla program_rounds identifica cada edición por programa y nombre de edición. Enlaza su fuente, conserva la fecha oficial de publicación o actualización disponible y registra la apertura como fecha y el cierre con zona horaria. El piloto inserta entidad, fuente, programa y edición en una sola sentencia parametrizada. Repetir la carga aplica las mismas claves y conserva la fecha de verificación más reciente.

Cada edición puede guardar el tipo de beneficio en program_rounds.benefit_type. La primera clasificación admitida es forgivable_credit. Las ediciones sin tipo verificado pueden conservar el campo vacío.

Las ediciones admiten exactamente una representación del cierre. closes_at conserva un instante oficial y closes_on conserva una fecha de Colombia cuando la fuente omite la hora. En el segundo caso, el directorio marca el día de cierre con horario por confirmar y cambia a cerrada al comenzar el día siguiente.

F4.1 no requiere una migración: el motor público consume requisitos estructurados definidos junto a los cuestionarios y conserva las respuestas exclusivamente en memoria del navegador. Cualquier requisito persistido deberá conservar identificación estable, obligatoriedad, explicación y evidencia antes de ampliar este piloto.

## Primer incremento de F5.1

`program_round_versions` conserva snapshots inmutables de cada alta o cambio en fechas de apertura y cierre, publicación o tipo de beneficio. Cada snapshot incluye la edición, su fuente oficial y la hora en que se verificó. El upsert escribe el snapshot en la misma sentencia que cambia la edición y solo cuando sus campos versionados difieren; reintentar una carga sin cambios no crea versiones duplicadas.

La migración inicializa una línea base de las ediciones existentes y deja su fecha de verificación vacía: el catálogo previo no guardaba una hora de verificación por edición. Las versiones posteriores sí incluyen la hora verificada. La ficha pública compara snapshots consecutivos y enlaza cada uno con su evidencia. Deriva un cambio de estado comparando los estados calculados para cada par consecutivo con hora registrada, usando las fechas del snapshot en su propia hora de verificación y los mismos criterios que el directorio. No se asigna un estado a una línea base sin hora ni se infieren pasos intermedios. No reconstruye cambios anteriores al primer snapshot; F5.1 sigue en progreso.

## Observaciones oficiales manuales por edición

La migración `0017_program_round_status_observations` crea un historial ligado por FK a `program_rounds`. Cada fila guarda la fecha de consulta, uno de los estados comunicados por la fuente (`open`, `closed` o `unavailable`), la nota, la URL oficial y la hora en que se registró en la base. La clave única por edición, fecha y URL hace idempotente la carga de snapshots ya revisados; las restricciones rechazan estados desconocidos, notas vacías y URL que no sean HTTPS sin credenciales.

`npm run db:seed` inserta únicamente las observaciones manuales explícitas y versionadas en `round-facts.ts`, después de comprobar que cada edición existe en el catálogo; el repositorio no actualiza ni elimina observaciones existentes. No lee páginas, no inventa eventos ni actualiza el estado calculado desde fechas. La ficha combina el historial persistido con esos snapshots para mantener la lectura mientras una base aún no tiene aplicada la migración; la ausencia de esta tabla no deshabilita los demás historiales. En una base autorizada, aplica la migración y vuelve a ejecutar el seed para persistir la línea base. Esta migración no se aplicó remotamente.

## Auditoría de revisión técnica de fuentes

La migración `0018_source_monitor_reviews` guarda cada decisión manual sobre una señal técnica mediante `workflow_dispatch`: fuente aprobada, decisión (`no_catalog_change` o `follow_up_required`), nota de una línea de hasta 500 caracteres, actor de GitHub y un identificador de ejecución único. La operación actualiza `source_monitor_state.needs_review` e inserta el evento de auditoría en una sola sentencia; repetir el mismo workflow run es idempotente. `follow_up_required` mantiene la señal en la cola y `no_catalog_change` la retira. No se guarda ni deriva un estado de convocatoria y la tabla no admite contenido libre de fuentes externas.

El endpoint público no puede escribir en esta tabla. El workflow solo corre desde `main`, para IDs de datasets allowlisted y con el `DATABASE_URL` ya utilizado por la sincronización. En el repositorio, GitHub limita el disparo manual a usuarios con permiso de escritura; se aplican localmente 0016 y 0018 en la base autorizada antes de usarlo. Ninguna migración se aplicó a Neon.

## Historial de cobertura

`program_round_coverage_versions` guarda el arreglo de territorios de cada versión, el identificador de la edición, su fuente oficial y la hora de verificación. El cargador agrega un snapshot si cambia la cobertura o cambia la fuente asociada; repetir una verificación idéntica no duplica el historial. La migración `0008_round_coverage_history` inicializa snapshots a partir de las coberturas ya publicadas en el catálogo, enlazándolas con la fuente registrada para cada edición. Como el catálogo previo no registraba cuándo se verificó la cobertura, esos snapshots tienen `verified_at` nulo y la ficha lo indica. No se infieren cambios previos a esta línea base.

## Historial de montos y financiación publicada

`program_round_financing_versions` conserva texto oficial asociado a cupos, presupuesto o recursos anunciados, sin convertirlo a valores numéricos ni estimar importes. Cada edición enlaza el texto a su fuente y hora de verificación. El cargador acepta el texto solo como evidencia textual, rechaza cadenas vacías y crea una nueva versión si cambia el texto o la fuente. Reintentos idénticos no duplican versiones.

La migración `0009_round_financing_history` copia únicamente los textos ya publicados en `round-facts.ts` para siete ediciones verificables y deja `verified_at` nulo porque el catálogo anterior no registraba una hora histórica de verificación. Las ediciones sin cupos, presupuesto o recursos oficiales publicados no reciben una línea base ficticia. El historial público informa esa ausencia y no presenta montos no oficiales.

## Historial de requisitos oficiales

`program_round_requirement_versions` conserva snapshots JSON de los requisitos estructurados a partir de las fuentes oficiales de las ediciones. Cada snapshot incluye fuente y hora de verificación; las claves estables permiten comparar requisitos añadidos, retirados o modificados. La escritura ocurre en la misma sentencia parametrizada que la edición, omite reintentos idénticos y registra una actualización solo cuando cambian los requisitos o la fuente. El catálogo anterior no guardaba la hora de verificación de estos requisitos: la migración `0010_round_requirement_history` conserva una línea base para las tres ediciones con requisitos en el asistente y deja `verified_at` nulo. No reconstruye cambios anteriores al snapshot inicial. El texto se mantiene vinculado a la fuente oficial; no se extrae de contenido no oficial ni se generan requisitos mediante IA.

## Checkpoints de sincronización · incremento F2.2

La migración `0011_source_sync_checkpoints` añade `sync_jobs` y `sync_checkpoints`. La primera registra cada intento por fuente con estado `running`, `completed` o `failed`, horas de inicio y fin, y un código de error limitado a identificadores como `HTTP_503`; no almacena mensajes remotos arbitrarios. Un índice único parcial permite un solo intento activo por fuente.

`sync_checkpoints` conserva el offset de la siguiente página, la última página confirmada, el intento y la hora de verificación. `commitSourceSyncPage` avanza el offset y completa el intento en una sola sentencia PostgreSQL cuando termina el conjunto. Entre páginas, una invocación reanuda el mismo trabajo activo para esa fuente; un reintento tras un fallo crea un nuevo intento. Repetir una página ya confirmada es idempotente; un salto de offset o un intento ya terminado se informa como error. Si falla el proceso antes de confirmar el checkpoint, la página puede repetirse y las escrituras idempotentes del catálogo evitan duplicar ediciones.

El checkpoint se confirma después de que el llamador haya persistido la página. La migración `0012_minvivienda_assignment_records` añade una tabla de evidencia histórica para el dataset S08, con clave única `(source_id, external_id)` y upsert por identificador estable de Socrata. Sus asignaciones permanecen separadas de `program_rounds`: un estado o asignación del conjunto nunca se interpreta como una convocatoria vigente. Cada página y su hora de verificación se persisten antes de confirmar el cursor, incluso cuando una ejecución procesa varias páginas; si falla el fetch o cualquiera de esas escrituras, el cursor de esa página no avanza y el reintento no duplica filas. Las filas rechazadas por validación también detienen el checkpoint.

`registerMinviviendaHousingSource` registra la URL del conjunto, la entidad y la licencia CC BY-SA 4.0 en `data_sources`. `runMinviviendaHousingSyncPages` conecta el adaptador SODA con el ejecutor y persistidor, hasta tres páginas por ejecución (300 filas como máximo). Confirma cada página antes de solicitar otra y, al alcanzar el límite, deja el trabajo activo y el siguiente offset confirmado para reanudarlo. Una página corta o vacía marca el conjunto como completo; offsets que no avanzan son rechazados. `SOCRATA_APP_TOKEN` es opcional; sin token, el transporte usa el acceso anónimo verificado y conserva sus reintentos acotados. F2.2 queda cerrado para SUIT y MinVivienda S08, las dos fuentes admitidas; no ingiere S02-S07 ni aplica migraciones a Neon en este cambio.

## Historial de altas y cambios observados en las fuentes

La migración aditiva `0014_source_record_history` añade `source_record_versions` para registrar las altas y cambios de los registros sincronizados de SUIT y MinVivienda. Cada snapshot enlaza la fuente registrada, el identificador externo, la hora de verificación y los campos públicos normalizados de esa fila. No se guardan datos personales ni se fabrica una línea base para filas que ya existían: el historial es prospectivo. Los upserts escriben el snapshot solo cuando la fila es nueva o alguno de sus campos confirmados difiere del registro actual; releer una fila igual no añade versiones. La escritura del historial y del registro actual ocurre en la misma sentencia, antes de confirmar el checkpoint, por lo que un reintento de página conserva el comportamiento idempotente.

Esta detección no convierte trámites SUIT ni asignaciones históricas de MinVivienda en ediciones de beneficios, no interpreta sus estados como vigencia y no concluye que un registro eliminado de una página haya dejado de existir. La ficha pública de cada edición sigue dependiendo de `program_round_versions` y sus snapshots específicos de cobertura, financiación y requisitos. Detectar ediciones nuevas de beneficios automáticamente sigue pendiente; no se conectó Neon ni se desplegó este incremento.

## Historial de actividad INDER · incremento F5.1

La migración `0015_inder_offer_records` crea `inder_offer_records` y `inder_offer_versions` como tablas separadas del historial genérico de fuentes. La identidad usa el `id` publicado por Datos.gov.co y conserva además `nombre_oferta`; fechas de actividad y estado se guardan tal como los informa el INDER. Cada fila nueva o cambio genera una versión idempotente asociada a la fuente licenciada, y una repetición sin cambios no crea historial adicional.

El conector lee como máximo una página de 100 filas por ejecución, reanuda con `sync_checkpoints` y conserva atribución/licencia en `data_sources`. No inserta estas ofertas en `program_rounds` ni en las tablas de trámites o asignaciones; actividad `Activo` no significa que haya inscripción abierta o cupos disponibles. La integración es manual y no se ejecutó una sincronización real ni una migración remota.
