# Decisiones técnicas propuestas

| ID | Decisión | Motivo | Revisión |
| --- | --- | --- | --- |
| D01 | Una aplicación Next.js y un script TypeScript en el mismo repositorio | Comparte contratos y persistencia con las rutas públicas | F1.1 |
| D02 | Separar programa permanente de cada edición | Preserva ciclos con fechas y reglas distintas | F1.2 |
| D03 | SUIT como referencia de trámites; fuentes gestoras para vigencia y reglas | El inventario histórico describe procedimientos | F2.1 |
| D04 | Reglas deterministas con procedencia y revisión de ambigüedades | Permite explicar cada resultado por requisito positivo, negativo, omitido o contradictorio sin persistir respuestas | F4.1 |
| D05 | GitHub Actions como candidato primario para ingestión programada | Aísla lotes extensos de las funciones web | F8.1 |
| D06 | Asistente sin perfil persistente | Reduce datos personales en infraestructura y registros | F4.2 |
| D07 | Hardware y servicios gratuitos durante el piloto | Conserva presupuesto y facilita ejecución local | F9.1 |
| D08 | Admitir MinVivienda S08 como segunda fuente nacional y mantenerlo como evidencia histórica | La API, identidad, licencia CC BY-SA 4.0, estabilidad mensual y campos públicos están comprobados; no demuestra vigencia ni aperturas | F2.1 |
| D09 | Versionar solo los campos de edición ya persistidos y enlazar cada versión con su fuente | Permite publicar diferencias comprobables sin inferir requisitos, montos, cobertura ni estados no capturados | F5.1 |
| D10 | Conservar montos y recursos solo como texto oficial versionado | Evita convertir, estimar o inferir importes; conserva fuente y hora cuando existe sin fabricar una base histórica | F5.1 |
| D11 | No automatizar Sapiencia S06 ni admitir nuevas ediciones hasta obtener condiciones institucionales explícitas | El HTML, RSS 2.0, sitemap y robots son accesibles, pero no se verificó licencia ni permiso para extracción, almacenamiento/versionado y redistribución; la cadencia real tampoco está establecida | F5.1 |
| D12 | Admitir la Oferta Institucional INDER solo como registro de actividad con tablas e historial propios | Datos.gov.co atribuye CC BY-SA 4.0, proveedor identificable, código/ID, fechas de actividad y estado. Estos campos no acreditan inscripciones abiertas ni se convierten en ediciones del catálogo | F5.1 |
| D13 | No agregar otro conector de ediciones hasta hallar una fuente con licencia/permiso documentado y hechos oficiales por edición | Las fuentes oficiales revisadas aportan páginas con autorización no acreditada, registros históricos de asignaciones/beneficiarios o ciclos de pago; no combinan identidad estable de edición con evidencia de apertura y estado | F5.1 |
| D14 | Mantener las decisiones territoriales en la escala oficial más específica y no ingerir códigos o contenido sin licencia verificable | DIVIPOLA comprueba Antioquia `05`, Medellín `05001` y El Peñol `05541`, pero el conjunto consultado tiene corte 2024 y no informa `licenseId`. Los pilotos se conservan como evidencia documental hasta contar con licencia actual y permiso de reutilización de cada fuente | F6.1 |
| D15 | Limitar el RSS de Prosperidad Social a una lectura manual única que no persiste resultados | El feed responde HTTP 200 y robots.txt no lo bloquea, por lo que un visor local bajo demanda muestra URL y fecha para revisión humana. La página de derechos de autor devuelve 403; no se automatiza sondeo, no se almacena/republica contenido, y el RSS no demuestra apertura ni estado de convocatoria | F5.1 |
| D16 | Registrar Fondo Emprender 168-2026 como snapshot manual, sin ampliar la automatización SENA | La consulta autorizada de la ficha oficial respalda identidad, fechas, presupuesto y cobertura. El estado se deriva solo de las fechas y requiere verificar el formulario; acceso permitido por robots.txt no constituye licencia ni autorización de reutilización automatizada | F5.1 |
