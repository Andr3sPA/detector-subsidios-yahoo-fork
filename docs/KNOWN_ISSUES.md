# Pendientes y bloqueos

| Referencia | Estado | Resolución |
| --- | --- | --- |
| F0.5 | BLOQUEADO | Origin está configurado. La sesión de Git requiere autenticación de GitHub antes de confirmar el SHA publicado |
| F2.1 / S02-S07 | PENDIENTE | Revisar alcance concreto de reutilización, endpoints alternos y cadencia real por cada fuente HTML |
| F6.1 | PENDIENTE · depende de F5.1 | Los códigos DIVIPOLA y las decisiones de admisión/exclusión están documentados, pero F5.1 sigue EN PROGRESO. Faltan la detección automática de nuevas ediciones y transiciones respaldadas por evidencia, una licencia verificable y actual para materializar códigos DIVIPOLA, y permisos explícitos de reutilización para Sapiencia/SENA. Ver [evaluación territorial](DATA_SOURCES.md#evaluacion-territorial-f61--2-de-diciembre-de-2026) |
| F2.1 | RESUELTO | Se admitió MinVivienda S08 por API SODA, licencia CC BY-SA 4.0 y datos oficiales mensuales; permanece como evidencia histórica, no como convocatoria activa |
| F5.1 / S06 Sapiencia | BLOQUEADO | No activar ingesta ni altas/cambios automáticos sin condiciones institucionales por escrito sobre extracción, almacenamiento/versionado, redistribución, atribución y frecuencia. Ver [evidencia y siguiente paso](DATA_SOURCES.md#evaluacion-de-automatizacion-sapiencia-s06-2-de-diciembre-de-2026) |
| F5.1 / INDER | ALCANCE LIMITADO | La Oferta Institucional se conserva como actividad con estado/fechas del proveedor en historial separado; no prueba apertura de inscripción ni disponibilidad de cupos. Ver [evidencia y límites](DATA_SOURCES.md) |
| F9.1 | PENDIENTE | Confirmar que el uso previsto encaja en Vercel Hobby y revisar límites efectivos de las cuentas |
| F5.1 | EN PROGRESO | El historial público versiona fechas, tipo de beneficio, cobertura, texto oficial de cupos o financiación y requisitos estructurados enlazados a su fuente. Las transiciones de estado se derivan solo entre snapshots consecutivos con `verified_at`; no se infieren pasos intermedios. La evaluación del 2 de diciembre no halló una fuente admisible con identidad y hechos de edición, fechas de convocatoria y licencia/permiso suficiente; no se automatizan altas ni nuevas transiciones. Ver [evidencia y bloqueo](DATA_SOURCES.md#evaluacion-f51-de-fuentes-oficiales-para-deteccion-de-ediciones-2-de-diciembre-de-2026) |
