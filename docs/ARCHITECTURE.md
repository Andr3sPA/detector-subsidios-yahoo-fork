# Arquitectura

- `src/app` contiene inicio, beneficios y fichas, asistente, categorías, calendario, territorios, fuentes, metodología, administración y endpoints internos. `src/components` agrupa componentes de interfaz.
- `src/services` separa adaptadores, ingesta, extracción, clasificación, cambios y elegibilidad. `src/repositories` y `src/db/schema` integran persistencia; `src/config` y `src/validators` validan entorno y contratos. `scripts`, `drizzle` y `tests` alojan ejecución, migraciones y pruebas.
- Adaptadores reciben configuración registrada y emiten candidatos tipados con URL canónica, fecha de consulta y evidencia de campos. Prioridad API, dataset, RSS, sitemap, archivo, HTML y navegador. RSS y sitemap sirven para descubrimiento; la evidencia determinante se consulta en la fuente.
- El transporte limita tamaño, tiempo, concurrencia y frecuencia por host, respeta Retry-After y aplica reintentos acotados. Usa caché condicional cuando es posible. Limita esquemas/dominios, rechaza redes privadas y valida cada redirección. El contenido externo se trata como datos y se renderiza como texto seguro.
- El lote normaliza, calcula huellas y persiste versión, cambios y checkpoint bajo transacción. El fallo de un adaptador conserva datos verificados de ese origen. El panel encola trabajos autorizados.
- Lecturas públicas cacheables y consultas parametrizadas. Asistente por POST con respuestas transitorias y sin cuerpo en logs, errores o analítica. Administración y sincronización protegidas por autorización y límites de frecuencia.
