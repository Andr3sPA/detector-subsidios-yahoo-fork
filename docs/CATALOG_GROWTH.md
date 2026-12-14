# Plan para ampliar el catálogo de apoyos

## Punto de partida · 13 de diciembre de 2026

El chequeo de producción encontró 15 ediciones enlazadas en la primera página de `/beneficios` y 8 con el filtro de inscripciones. Son cifras de las páginas observadas. El repositorio también tiene programas y servicios en `/transferencias`, fuera de la búsqueda principal. El seed publica fichas curadas. Gemini descubre candidatos que quedan en revisión y su configuración actual procesa hasta tres por ejecución quincenal.

## 1. Ampliar lo que ya se puede encontrar

- Mostrar en la búsqueda principal las fichas verificadas de la guía en un bloque de programas y apoyos continuos, con los filtros de tema, tipo y territorio que apliquen. Conservar el contador de convocatorias y el calendario para ediciones con fechas.
- Etiquetar por separado transferencias, subsidios de vivienda, becas, créditos condonables, cofinanciación y servicios. Dar prioridad a los apoyos con monto o cobertura verificables y un canal oficial que explique cómo acceder.
- Meta del primer lote: revisar 12 candidatos y publicar de 6 a 10 fichas nuevas si cumplen los criterios. Medir también cuántas aparecen con una búsqueda por municipio y cuántas tienen monto o cobertura y canal verificables.

## 2. Primeras fuentes para revisar

| Prioridad | Fuente | Primer lote |
| --- | --- | --- |
| 1 | [Hábitat Bogotá](https://habitatbogota.gov.co/index.php/vivienda-digna) | Oferta Preferente, Reactiva tu Compra y Reduce tu Cuota. Revisar cupos y trámite de cada modalidad, y deduplicar ediciones existentes. |
| 1 | [Fondo Emprender del SENA](https://www.sena.edu.co/empleabilidad/fondo-emprender) | Revisar los términos de convocatorias nacionales y territoriales. Clasificar el capital semilla según sus condiciones de condonación. |
| 1 | [Becas vigentes de ICETEX](https://web.icetex.gov.co/becas/becas-para-estudios-en-el-exterior/becas-vigentes) | Priorizar becas con cobertura clara y cierre verificable para colombianos. Separar matrícula de manutención y de créditos. |
| 2 | [SINAC de Minculturas](https://sistemaconvocatorias.mincultura.gov.co/home) | Revisar becas, estímulos y cofinanciación por portafolio. Los anuncios de desembolsos corresponden a procesos de asignación previos. |
| 2 | [MinAgricultura](https://www.minagricultura.gov.co/convocatorias/page) | Revisar Alianzas Productivas y otras convocatorias que aporten recursos. Identificar si solicita el productor, la asociación o un aliado. |
| 2 | [FINAGRO, lineamientos 2026](https://www.finagro.com.co/sites/default/files/2026-10/Resoluci%C3%B3n%2004%20de%202026_Lineaminientos%20Incentivos%2C%20subsidios%20y%20programas.pdf#page=17) | Evaluar ICR y confirmar el plan anual, el intermediario, los requisitos y la disponibilidad oficial antes de publicar. |

Son fuentes candidatas. En cada ficha registrar entidad, modalidad, público, territorio, monto o cobertura, fechas cuando existan, canal, evidencia oficial y fecha de revisión. Para publicar una apertura exigir una fuente específica de esa edición. Si solo existe información del programa, publicar orientación con disponibilidad por confirmar. Evitar usar las cifras de asignaciones históricas como oportunidades vigentes.

## 3. Automatizar el descubrimiento por etapas

1. Preferir API, RSS o datos abiertos con licencia clara. Usar [Datos.gov.co](https://herramientas.datos.gov.co/sites/default/files/2026-10/E8_%20Documento%20Estrategia%20Datos%20Abiertos%20Colombia.pdf#page=46) para encontrar fuentes y consultar su metadata. Confirmar que cada dataset describa oferta o postulaciones. Los registros de beneficiarios quedan fuera.
2. Para HTML público, evaluar permiso de reutilización y reglas de acceso por fuente. Si se aprueba, usar el extractor existente o [Cheerio](https://cheerio.js.org/) si se necesitan selectores HTML más robustos. El scraping en este proyecto consiste en leer páginas autorizadas, quitar navegación y formato, y extraer hechos breves con su fuente. Probar cambios de estructura con ejemplos locales antes de programar el extractor.
3. Ejecutar un piloto bajo demanda en GitHub Actions con dos fuentes y como máximo diez páginas por corrida. Usar caché condicional HTTP, timeout, ejecución secuencial y una sola corrida concurrente. Si la mayoría de candidatos resulta útil y el costo de revisión es manejable, probar una frecuencia semanal para el descubrimiento sin IA. [Facturación de GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions).
4. Reusar la cola de revisión y Gemini solo para proponer campos a partir de texto ambiguo. Deduplicar por entidad, programa e identificador oficial de edición. La revisión verifica la fuente y publica mediante el flujo curado. Mantener el scraping y la IA fuera de las solicitudes de Vercel.

## Qué sigue

La [cola activa del plan maestro](../PLAN.md#cola-activa) indica qué retomar. Mide fichas útiles publicadas, oportunidades con acceso confirmado, municipios cubiertos y candidatos descartados por fuente. Registra si cada ficha quedó en el repositorio, cargada en la base o verificada públicamente.

## Publicar un lote curado

1. Integra las fichas revisadas en `main`. Verifica que el secreto `DATABASE_URL` de GitHub Actions apunte a la base que sirve el directorio público.
2. En **Actions → Publicar catálogo curado → Run workflow**, selecciona `main`. La ejecución carga el seed en modo de inserción y puede repetirse. Reutiliza el secreto del descubrimiento quincenal.
3. Revisa el resumen de la carga y prueba las fichas concretas del lote. El comando general puede pasar con una ficha antigua aunque falten las nuevas. Confirma también los cierres en el calendario y registra el resultado en [PROGRESS.md](../PROGRESS.md).

```text
npm run app:check -- https://detector-subsidios.vercel.app --expect-round=ant-campo-milagro-sucre/2026 --expect-round=icetex-beca-maestria-nebrija/2027-2028 --expect-round=icetex-beca-maestria-uoc/2026 --expect-round=icetex-beca-maestria-china/2027-2028 --expect-round=icetex-beca-doctorado-china/2027-2028 --expect-round=icetex-descuentos-maestria-salford/2027 --expect-round=icetex-beca-gobierno-digital-singapur/2027
```

Comprueba también el lote de cursos:

```text
npm run app:check -- https://detector-subsidios.vercel.app --expect-round=icetex-beca-tvet-singapur/2027 --expect-round=icetex-beca-analitica-india/2027 --expect-round=icetex-beca-ingles-india/2027 --expect-round=icetex-beca-liderazgo-india/2027 --expect-round=icetex-beca-mercados-carbono-singapur/2027
```

## Inventario de becas de ICETEX

En GitHub, abre **Actions → Inventario de becas ICETEX → Run workflow** y selecciona `main`. En local, con las dependencias instaladas, ejecuta `npx tsx scripts/discover-icetex-scholarships.ts`.

El resumen agrupa los enlaces por coincidencia con las fichas curadas de ICETEX del repositorio. Para los enlaces pendientes, abre la fuente y confirma fechas, cobertura, población, canal y si corresponde a una edición existente. Registra el resultado en `Progress.md`.

## Inventario de apoyos rurales

En **Actions → Inventario de apoyos rurales → Run workflow**, selecciona `main`. En local, ejecuta `npx tsx scripts/discover-rural-support.ts`. El piloto consulta la primera página de noticias de la ANT y el índice de circulares de FINAGRO. Detecta términos como ICR, LEC, cofinanciación y alivio. El informe conserva señales de cierre para relacionarlas con la circular de apertura durante la revisión.
