# Detector de Subsidios Colombia

Proyecto de catálogo público y asistente de compatibilidad para oportunidades gubernamentales en Colombia.

## Cómo retomar

1. Lee [PLAN.md](PLAN.md) y [PROGRESS.md](PROGRESS.md), y revisa `git status -sb` y `git remote -v`.
2. Consulta [DECISIONS.md](DECISIONS.md) y [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) antes de tomar una tarea.
3. Tras aprobación explícita del plan, comienza por F1.1. Actualiza el estado de la tarea y registra verificaciones en PROGRESS.md al terminarla.
4. Para publicar la fase 0, configura el remoto GitHub autorizado y ejecuta `git push -u origin main`. Confirma la publicación con `git ls-remote origin refs/heads/main` y contrasta el SHA con `git rev-parse HEAD`.

La rama inicial es `main`. La fase 0 contiene investigación y diseño. La aprobación habilita la implementación del esqueleto.
