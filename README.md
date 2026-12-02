# Detector de Subsidios Colombia

Proyecto de catálogo público y asistente de compatibilidad para oportunidades gubernamentales en Colombia.

## Cómo retomar

1. Lee [PLAN.md](PLAN.md) y [PROGRESS.md](PROGRESS.md), y revisa `git status -sb` y `git remote -v`.
2. Consulta [DECISIONS.md](DECISIONS.md) y [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) antes de tomar una tarea.
3. Continúa por la primera tarea pendiente en el plan y registra las verificaciones en PROGRESS.md al terminarla.
4. Publica con `git push origin main`. Si Git Credential Manager pide iniciar sesión en Windows, ejecuta `git credential-manager github login` en tu terminal y completa el acceso en GitHub. Confirma la publicación con `git ls-remote origin refs/heads/main` y contrasta el SHA con `git rev-parse HEAD`.

La rama inicial es `main`.

## Desarrollo local

Requiere Node.js 20.19 o superior. Ejecuta `npm ci` y `npm run dev`, y abre http://localhost:3000. Las páginas iniciales funcionan con estados vacíos.

Para validar, ejecuta `npm run test`, `npm run lint`, `npm run typecheck` y `npm run build`. Instala Chromium con `npx playwright install chromium` y ejecuta `npm run test:e2e` con el build disponible. Playwright usa el puerto local 3187. Si está ocupado, define `PLAYWRIGHT_TEST_PORT` en la terminal de pruebas.

`npm run db:generate` genera migraciones a partir del esquema. `npm run db:migrate` aplica migraciones a la base configurada. Úsalo solo después de confirmar el destino y la autorización. Ver [entorno](docs/ENVIRONMENT.md).

Después de migrar una base Neon nueva, ejecuta `npm run db:seed` para cargar las ediciones verificadas que faltan. El comando se puede reintentar si se interrumpe. Usa la conexión configurada en `DATABASE_URL` y conserva las ediciones existentes.

Ejecuta `npm run sources:verify` para comprobar los enlaces institucionales de la sección Fuentes oficiales. El comando revisa acceso a las páginas registradas. Las fechas de inscripción se comprueban con evidencia de cada convocatoria.

`npm run sources:sync:minvivienda` sincroniza una página (hasta 100 filas) del dataset SODA de asignaciones históricas de MinVivienda a la base configurada en `DATABASE_URL`, y reanuda desde el último checkpoint confirmado al repetirlo. Requiere aplicar las migraciones antes de ejecutarlo. `SOCRATA_APP_TOKEN` es opcional; sin esa variable, usa el acceso anónimo verificado.

`npm run sources:sync:suit` sincroniza una página (hasta 100 filas) del detalle SUIT `48fq-mxnm` a la base configurada en `DATABASE_URL` y reanuda desde el checkpoint confirmado. Requiere aplicar las migraciones antes de ejecutarlo. `SOCRATA_APP_TOKEN` es opcional. Los trámites se guardan como referencias administrativas con su número único, entidad, fuente y licencia; no se convierten en beneficios ni convocatorias.
