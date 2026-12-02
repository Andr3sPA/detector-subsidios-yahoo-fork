# Inventario de fuentes y evidencias

Sondas de lectura del 25 de noviembre de 2026, sin autenticación. Las frecuencias propuestas son intervalos de consulta del piloto. La frecuencia editorial queda por medir.

| ID y fuente | Evidencia y formato | Automatización y estado |
| --- | --- | --- |
| S01 · [Datos.gov.co / SUIT](https://www.datos.gov.co/en/Funci-n-p-blica/Hist-rico-de-tr-mites-reportados-en-el-SUIT/dd24-8p6w) | [SODA](https://www.datos.gov.co/resource/dd24-8p6w.json?$limit=1) devolvió HTTP 200 y un registro; [metadatos](https://www.datos.gov.co/api/views/dd24-8p6w.json) devolvieron HTTP 200 e identificador de licencia CC_40_BY_SA | Viable como referencia histórica, consulta inicial semanal. Revisar atribución y obligaciones de distribución. El token es opcional y eleva límites de peticiones |
| S02 · [Prosperidad Social](https://prosperidadsocial.gov.co/sgpp/transferencias/renta-ciudadana/) | Página HTML 200 con programa y resoluciones. [RSS](https://prosperidadsocial.gov.co/feed/) 200 como aviso editorial. [Robots](https://prosperidadsocial.gov.co/robots.txt) 200 y excluye wp-admin. [Sitemap anunciado](https://prosperidadsocial.gov.co/wp-sitemap.xml) 404 | Piloto nacional condicionado a revisar la [política de uso de contenido](https://prosperidadsocial.gov.co/conocimiento/) y validar extracción. Consulta diaria durante ciclos. Excluir consultas individuales |
| S03 · [Minvivienda](https://ventanilla.minvivienda.gov.co/es/programa/mi-casa-ya) | HTML 200 con información de trámite. [Documento ministerial](https://www.minvivienda.gov.co/system/files/citacion/074-2026.pdf) muestra por qué una ficha publicada requiere contrastar vigencia | Candidato nacional; validar términos, normativa y cambios antes de activar. Sondeo semanal sugerido |
| S04 · [SENA / Fondo Emprender](https://www.sena.edu.co/empleabilidad/fondo-emprender) | HTML 200 con listados y enlaces a convocatorias. [Normograma](https://normograma.sena.edu.co/compilacion/docs/acuerdo_sena_0003_2026.htm) aporta evidencia normativa | Candidato nacional condicionado. Los [términos del SENA](https://historico.sena.edu.co/es-co/Paginas/politicasCondicionesUso.aspx) distinguen descarga informativa con atribución de reproducción y almacenamiento sujetos a autorización. Para F2 se debe confirmar el alcance o elegir un conjunto con licencia explícita. Sondeo diario sugerido |
| S05 · [ICETEX](https://web.icetex.gov.co/es/participa/calendario-de-eventos) | HTML 200 y enlaces a calendarios separados. [SNIBCE](https://snibce.icetex.gov.co/) es otra entrada de descubrimiento | Alternativa nacional. Validar tipos de financiación, fechas y condiciones por ficha; sondeo diario sugerido |
| S06 · [Sapiencia](https://sapiencia.gov.co/convocatorias/) | HTML 200 con estados, fechas y tipos. [RSS](https://sapiencia.gov.co/feed/) 200. [Robots](https://sapiencia.gov.co/robots.txt) 200 con entradas específicas de Google. Sitemap probado no validó el certificado | Piloto Medellín condicionado a [políticas institucionales](https://sapiencia.gov.co/politicas-institucionales-y-de-mipg/) y admisión de campos. Sondeo diario sugerido |
| S07 · [Gobernación de Antioquia](https://www.antioquia.gov.co/index.php/secretaria-educacion/la-gobernacion-de-antioquia-abre-nueva-convocatoria-de-becas-jovenes-pa-lante-para-impulsar-el-acceso-a-la-educacion-superior) | HTML 200 de publicación institucional de educación | Piloto departamental. Identificar primero un listado que se pueda monitorear y comprobar las bases de cada edición. Sondeo semanal sugerido |
| S08 · [MinVivienda · Subsidios de Vivienda Asignados](https://www.datos.gov.co/Vivienda-Ciudad-y-Territorio/Subsidios-De-Vivienda-Asignados/h2yr-zfb2) | La API SODA devolvió HTTP 200 con programa, entidad territorial, año, estado, hogares y valor; los metadatos identifican CC BY-SA 4.0, cobertura nacional y actualización mensual | Segunda fuente nacional admitida como evidencia de subsidios históricos/asignados. El adaptador normaliza identidad y cuentas; no interpreta asignaciones como oportunidad abierta ni vigencia actual. Consulta mensual sugerida |

S01 y S08 tienen API y licencia verificadas en esta fase. Para S02–S07 quedan por verificar, cuando apliquen, API, datasets, RSS, sitemap, restricciones, límites y alcance concreto de reutilización. Los dos RSS comprobados sirven para descubrimiento y pueden incluir publicaciones ajenas al catálogo.

## Reutilización

El criterio de admisión revisa licencia por dataset, términos del sitio, robots, autenticación y derechos de terceros. La Ley 1712 distingue los datos abiertos de otros contenidos públicos. Para el histórico SUIT, los metadatos identifican CC BY-SA 4.0; conservar atribución a Función Pública, licencia y aviso de modificaciones, y aplicar compartir igual cuando corresponda a la redistribución. SODA permite consultas básicas anónimas sujetas a límites por IP. [Ley 1712](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php/norma.php?i=56882) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) · [Tokens Socrata](https://dev.socrata.com/docs/app-tokens)

Para páginas institucionales, registrar qué campos se pueden extraer y redistribuir antes de activar cada adaptador. Enlazar al original, redactar resúmenes propios cuando se permita y conservar solo la evidencia necesaria. Omitir datos personales, formularios, listados de beneficiarios y documentos completos. Cualquier bloqueo se registra y mantiene la fuente deshabilitada hasta resolverlo.

## Expansión

Pendientes para rondas siguientes: GOV.CO para descubrimiento; Ministerio de Educación, Trabajo, Agricultura, Comercio y MinTIC; Fondo Nacional del Ahorro, ADR, ANT, Unidad para las Víctimas, Colpensiones y DNP; alcaldías, gobernaciones, secretarías e institutos territoriales. Evaluar datos territoriales oficiales antes de cargar códigos de municipios y departamentos. Registrar para cada fuente la URL oficial, formatos, autenticación, límites, términos, cadencia observada y decisión de activación.

En preparación de F2 se identificó [ICETEX Becas Vigentes](https://www.datos.gov.co/Educaci%C3%B3n/Icetex-Becas-Vigentes/9ghi-7xv6), enlazado desde el [uso oficial del portal](https://herramientas.datos.gov.co/usos/tablero-de-becas-adjudicadas-icetex). Los endpoints de metadatos y de datos devolvieron HTTP 403 en la sonda anónima. La licencia y la vigencia quedan sin comprobar.

## SUIT detallado en F2.1

El histórico S01 contiene conteos por entidad y periodo. Para consultar trámites individuales se verificó el [detalle SUIT 48fq-mxnm](https://www.datos.gov.co/Funci-n-p-blica/Detalle-de-la-informaci-n-registrada-en-el-SUIT-po/48fq-mxnm). Los [metadatos](https://www.datos.gov.co/api/views/48fq-mxnm.json) devolvieron HTTP 200 y licencia CC BY-SA 4.0. Una consulta anónima ordenada por ID devolvió HTTP 200 y un registro, con los campos de identidad, nombre, entidad y fecha de actualización. El adaptador conserva esos campos como referencias de trámites. La fecha se mantiene como dato de la fuente y el registro no se interpreta como un beneficio vigente.

## MinVivienda detallado en F2.1

El conjunto S08 reúne subsidios familiares de vivienda asignados por Fondo Nacional de Vivienda y cubre 2003 en adelante. Los metadatos públicos señalan al Ministerio de Vivienda, Ciudad y Territorio como entidad, cobertura nacional, frecuencia mensual y licencia CC BY-SA 4.0. Una consulta anónima a `h2yr-zfb2` devolvió HTTP 200 con programa, departamento, municipio, año de asignación, estado, hogares y valor asignado.

El adaptador conserva esos campos como evidencia histórica y territorial. No conserva datos personales ni registra fechas de inscripción. Un registro asignado no significa que exista una convocatoria vigente ni que se pueda solicitar el beneficio; esas condiciones requieren una publicación o resolución independiente de MinVivienda. La fuente admite atribución y distribución bajo CC BY-SA 4.0, con aviso de cambios y licencia compatible para reutilización derivada.

El incremento F2.2 persiste las filas válidas de este conjunto en `minvivienda_assignment_records`, enlazadas al dataset, su licencia y hora de verificación. Usa `row_id` como identificador estable para reintentos idempotentes. Si una página contiene filas que el adaptador rechaza, no se guarda su checkpoint. La persistencia no añade estas asignaciones históricas al catálogo de convocatorias ni deduce aperturas, cierres o vigencia.

## Persistencia del detalle SUIT · F2.2

`npm run sources:sync:suit` conecta el adaptador de `48fq-mxnm` con el ejecutor SODA y confirma una página por invocación. Conserva el número único del trámite, su identificador de fila del proveedor, nombre, entidad y fecha de actualización publicada en `suit_procedure_records`. La identidad de negocio se deduplica por `(source_id, procedure_number)` y el identificador de fila queda preservado para trazabilidad.

La fuente se enlaza con el Departamento Administrativo de la Función Pública y la licencia CC BY-SA 4.0 mediante `data_sources`. Se conserva la fecha de verificación; los campos se normalizan a nombres propios del esquema y permanecen enlazados a la fuente original para atribución y aviso de cambios. Son referencias de trámites administrativos, no beneficios, subsidios ni evidencia de que una convocatoria esté abierta. El mismo runner y paginador genéricos usados por MinVivienda mantienen los reintentos acotados del transporte; las filas rechazadas no se persisten ni avanzan el checkpoint.

F2.2 queda COMPLETADO dentro del alcance estricto de las dos fuentes admitidas. SUIT se sincroniza una página por invocación cada lunes a las 12:17 UTC y MinVivienda S08 hasta tres páginas de 100 filas el día 1 a las 12:17 UTC. Ambas retoman desde checkpoints confirmados y permiten ejecución manual; no hacen barridos ilimitados. SUIT conserva trámites administrativos y MinVivienda asignaciones históricas, sin convertirlos en beneficios vigentes. Las candidatas S02-S07 quedan fuera por términos/licencia pendientes y su exclusión no equivale a integrar nuevos beneficios ni completar F5.1.

## Enlaces nacionales verificados

La página Fuentes oficiales incluye enlaces institucionales de [Renta Ciudadana](https://prosperidadsocial.gov.co/sgpp/transferencias/renta-ciudadana/), [Renta Joven](https://prosperidadsocial.gov.co/sgpp/transferencias/renta-joven/), [Fondo Emprender](https://www.sena.edu.co/empleabilidad/fondo-emprender), [Talento Capital Formación 10.1](https://www.agenciaatenea.gov.co/convocatorias/talento-capital-formacion-101) y el [Portal de subsidios de vivienda del Meta](https://vivienda.meta.gov.co/). El registro conserva únicamente el nombre del programa, la entidad y su URL pública.

El verificador usa una allowlist explícita de hosts exactos: `prosperidadsocial.gov.co`, `www.sena.edu.co`, `www.agenciaatenea.gov.co` y `vivienda.meta.gov.co`. No usa comodines ni subdominios implícitos. Solo admite HTTPS sin puerto, credenciales, consulta ni fragmento. Cada sonda usa `HEAD`, timeout acotado y `redirect: "manual"`; no hace resolución DNS ni rastreo SSRF ni sigue redirecciones. Solo si `vivienda.meta.gov.co` devuelve HTTP 500 a `HEAD`, hace un único `GET` a la misma URL ya validada, también con redirecciones manuales y timeout de 12 segundos. Cancela el cuerpo inmediatamente después de recibir las cabeceras; requiere HTTP 200 y `text/html` también en ese fallback. No habilita `GET` de respaldo para los demás hosts ni para otros estados de `HEAD`. Un HTTP 200 con HTML confirma acceso en el momento de la sonda; no prueba vigencia futura ni licencia de reutilización.

La admisión de Agencia Atenea se basa en que su página y ficha son publicaciones institucionales bajo el dominio oficial `agenciaatenea.gov.co`, comprobadas con HTTP 200 sin redirección. Para Vivienda Meta se usó el portal oficial de la Gobernación del Meta en `vivienda.meta.gov.co`. El portal devolvió HTTP 200 y HTML a `GET`, mientras que la sonda `HEAD` dio HTTP 500; el verificador usa únicamente el fallback limitado descrito arriba. Ambos dominios quedan bloqueados si se representan con subdominios, sufijos añadidos o puertos alternativos.

El [aviso de Prosperidad Social](https://prosperidadsocial.gov.co/aviso-de-privacidad/) no confirmó una licencia de republicación para las fichas. Los [términos publicados por SENA](https://historico.sena.edu.co/es-co/Paginas/politicasCondicionesUso.aspx) contemplan restricciones a la reproducción y el almacenamiento. Ambos portales quedan enlazados como referencias mientras se identifica evidencia con condiciones de reutilización apropiadas para importar campos al catálogo.

## Piloto territorial de lectura · INDER Medellín

La [Oferta Institucional del INDER](https://www.datos.gov.co/d/kvs2-zsr7) tiene [metadatos públicos](https://www.datos.gov.co/api/views/kvs2-zsr7.json) que atribuyen el conjunto al Instituto de Deportes y Recreación de Medellín y registran licencia CC BY-SA 4.0. Los datos indicaban última actualización del 18 de noviembre de 2026 en la consulta del 26 de noviembre. La [API SODA](https://www.datos.gov.co/resource/kvs2-zsr7.json) respondió sin token con campos de oferta, proyecto, actividad y estado.

El adaptador conserva la identidad y el estado tal como los comunica el proveedor y normaliza las fechas de actividad. Excluye campos de formador y gestor territorial. La condición Activo describe el estado de la oferta en el conjunto. La disponibilidad de cupos y las fechas o condiciones de inscripción requieren evidencia adicional del INDER. Este piloto es de lectura y la integración territorial completa sigue en F6.1.

También se revisaron los metadatos de Convocatorias culturales Distrito de Barranquilla (gkvy-gxyv) y de la oferta de trámites de la Rama Ejecutiva (k7xp-z2d2). El primero registra ganadores históricos y el segundo describe procedimientos. Ninguno aporta evidencia directa de inscripciones actuales.

## Evidencia de pagos para Renta Joven

El [comunicado de Prosperidad Social del 25 de noviembre de 2026](https://prosperidadsocial.gov.co/Noticias/prosperidad-social-entregara-la-sexta-transferencia-de-renta-joven-a-72-244-participantes-del-programa/) informa un ciclo de transferencias del 26 de noviembre al 9 de diciembre de 2026 para participantes. El registro piloto conserva solo la fuente, el tipo de evidencia y las fechas publicadas. Para confirmar una apertura se necesita un comunicado de inscripción del mismo programa con un intervalo que cubra la fecha de consulta. Ante evidencia insuficiente, se conserva la apertura sin confirmar. Los avisos de cierre, modificaciones y ediciones superpuestas se tratarán antes de conectar esta lógica al catálogo.

## Piloto de persistencia · Fondos Sapiencia Pregrados 2027-1

[Sapiencia anunció la convocatoria](https://sapiencia.gov.co/832-nuevos-cupos-creditos-condonables-para-educacion-superior/) el 29 de octubre de 2026. La apertura se anunció para ese mismo día, sin horario en el comunicado, y el cierre para el 19 de noviembre de 2026 a las 12:00, hora de Medellín. El [listado oficial](https://sapiencia.gov.co/convocatorias/) identifica la convocatoria como cerrada. La modalidad publicada es crédito condonable.

El piloto usa únicamente el nombre, la edición, las fechas, la entidad y el enlace institucional. La apertura se conserva con precisión de día y el cierre con hora exacta. El registro de prueba se mantiene en una base aislada y la incorporación pública de contenido sigue sujeta a las [políticas de Sapiencia](https://sapiencia.gov.co/politicas-institucionales-y-de-mipg/).

### Fondos Sapiencia Pregrados 2026-1

El [anuncio oficial de Sapiencia del 27 de octubre de 2025](https://sapiencia.gov.co/alcaldia-de-medellin-359-cupos-creditos-condonables-educacion-superior/) ubica la convocatoria en el primer semestre de 2026, con apertura el 27 de octubre de 2025 y cierre el 20 de noviembre de 2025 al mediodía, hora de Medellín. Se conserva la apertura con precisión de día en el esquema actual. La modalidad documentada es crédito condonable. Se registran hechos y enlace, con una fuente distinta a la edición 2027-1.

## SENA · Fondo Emprender 309

Los [términos oficiales para El Peñol, Antioquia](https://historico.sena.edu.co/es-co/trabajo/FONDOEMPRENDER1/2026/MAYO/Convocatoria%20No%20309_EL%20PE%C3%91OL%20%20%2813-05-2026%29%20%282%29.pdf) indican apertura el 14 de mayo de 2026 y cierre el 11 de junio de 2026 en el cronograma de la sección 2.6. El expediente institucional lista el documento el 14 de mayo. El piloto conserva únicamente los hechos del cronograma y la URL original. Registra la modalidad como financiación y el cierre con precisión de día.

## SENA · Fondo Emprender 329, San Agustín

La [ficha oficial](https://www.fondoemprender.com/SitePages/FondoEmprenderConv3292026.aspx) y los [términos de referencia](https://www.fondoemprender.com/DocsConvocatoriasNacionales/2026/Noviembre/Convocatoria%20San%20Agust%C3%ADn.pdf) coinciden en la apertura del 13 de noviembre y el cierre del 20 de noviembre de 2026. El registro toma la apertura como fecha de publicación operativa y conserva el cierre con precisión de día. El informe final está previsto para el 2 de diciembre. Esa fecha corresponde a evaluación y queda en la ficha como referencia.

## SENA · Fondo Emprender 162 · Indígenas

La [ficha de Fondo Emprender](https://www.fondoemprender.com/SitePages/FondoEmprenderConv1622026.aspx) y los [términos del SENA](https://www.sena.edu.co/es-co/trabajo/FONDOEMPRENDER1/2026/MARZO/Convocatoria%20No%20162_Ind%C3%ADgenas%20.pdf) indican cobertura nacional, apertura el 2 de marzo y cierre el 30 de abril de 2026. Se conserva la fecha de cierre sin asignar una hora. El presupuesto total publicado es $8.000 millones COP. Como fecha de publicación verificada se usa el [comunicado institucional del 9 de marzo](https://historico.sena.edu.co/es-co/Noticias/Paginas/noticia.aspx?IdNoticia=9082), que identifica expresamente la edición.

## SENA · Fondo Emprender 168, Volver a Crecer

La [ficha del Fondo Emprender](https://www.fondoemprender.com/SitePages/FondoEmprenderConv1682026.aspx) y los [términos de referencia](https://www.fondoemprender.com/DocsConvocatoriasNacionales/2026/Octubre/CONVOCATORIA%20No.%20168%20VOLVER%20A%20CRECER_M.pdf) coinciden en la apertura del 27 de octubre y el cierre del 30 de diciembre de 2026 a las 6:00 p. m., hora de Colombia. Se usa la apertura como fecha operativa de publicación. La edición única abarca seis departamentos y exige acreditar afectación y formalización. La ficha oficial enlaza las bases y el acceso a la plataforma.

## Atenea · Talento Capital Formación 10.1

La [ficha oficial](https://www.agenciaatenea.gov.co/convocatorias/talento-capital-formacion-101), publicada el 19 de noviembre de 2026, indica apertura el 23 de noviembre a las 3:00 p. m. y cierre el 20 de diciembre a las 11:59 p. m., hora de Colombia. El registro conserva ambas horas exactas en la zona de Colombia. El [lineamiento para aspirantes](https://agenciaatenea.gov.co/transparencia-acceso-informacion-publica/1-informacion-de-la-entidad/13-mapas-y-cartas-descriptivas-de-los-procesos-2023/l61ep-lineamiento-operativo-dirigido-aspirantes-convocatoria-101-talento-capital-formacion) precisa la edad mínima de 18 años cumplidos al cierre, el título de bachiller y la residencia en Bogotá. La fuente enlaza la inscripción en SICORE.

## Meta · Mi Casa Segura 2026-2

La [Resolución 014 de 2026](https://devx.meta.gov.co/media/centrodocumentacion/2026/09/30/Resoluci%C3%B3n_014_de_2026.pdf), expedida el 29 de septiembre, confirma postulaciones del 22 de junio al 15 de diciembre de 2026 para el subsidio complementario de vivienda nueva de interés social en Villavicencio. El 30 de septiembre fue el corte de la primera etapa de revisión. El documento conserva el 15 de diciembre como cierre general, con precisión de día. La [Gobernación del Meta identifica la edición como 2026-2](https://meta.gov.co/noticias/rafaela-cort%C3%A9s-pide-al-gobierno-nacional-incluir-en-su-agenda-la-soluci%C3%B3n-definitiva-al-problema-del-agua-de-villavicencio./4951). El [portal Vivienda Meta](https://vivienda.meta.gov.co/) permite caracterizar, postular y consultar el estado de la solicitud.
