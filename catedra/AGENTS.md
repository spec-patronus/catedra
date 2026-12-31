# AGENTS.md — Reglas fijas del proyecto Cátedra (ULSA)

> **Continuidad:** Al empezar cada sesión, lee `../CONTEXTO_CATEDRA.md` para ver el estado real verificado del proyecto; actualízalo al terminar cada etapa.

## Propósito
**Cátedra** es una única aplicación Angular para docentes de la Universidad Tecnológica La Salle (ULSA), León, Nicaragua, que unifica la gestión docente diaria (*Inicio*, *Mis clases*, *Horario*, *Tareas*, *Proyector*, *Laboratorio*, *Ajustes*) con la planificación didáctica (*Syllabus*, *Plan de Clase Semanal*, *Repertorio V4*, *Exportación .docx*).

## Reglas de arquitectura
1. **Angular moderno:** Standalone components, Signals, `@if`/`@for`/`@switch`, rutas lazy (`loadComponent`), `ChangeDetectionStrategy.OnPush`, `inject()`.
2. **Sistema de diseño único:** Angular Material + CDK sobre tema propio basado en los tokens CSS de `CátedraPro-mejorado-1.html` (`--bg`, `--pn`, `--ink`, `--mu`, `--ln`, `--ac`, `--ac2`, `--gr`, `--ok`, `--warn`, `--bad`, `Bricolage Grotesque`, radios `12/18/999 px`). Todo componente —incluidos los del planificador— usa los componentes de `shared/ui`.
3. **Estado y persistencia:** Servicios con signals por dominio (`ClasesStore`, `PlanesStore`, `SyllabusStore`, `AjustesStore`). Persistencia en **IndexedDB (Dexie)** detrás de interfaces `*Repository` preparadas para conectar un backend FastAPI/Python futuro. Migración automática de claves `catedra.*` desde `localStorage`.
4. **Repertorio único:** `repertorio.v4.json` (27 técnicas A, 113 fases, 14 actividades B) es la única fuente de técnicas y fases. Nunca duplicar técnicas en componentes. Respetar `advertencias` (ej. `A24` acciones vacías) sin inventar contenido institucional.
5. **Exportación Word:** `ExportDocxService` con `docxtemplater` + `pizzip` sobre la plantilla oficial. No reconstruir el `.docx` desde cero por código.
6. **Matemática segura:** Prohibido `new Function` o `with(Math)`. Usar parser seguro y KaTeX para renderizado. Lógica de graficadora, integrales, simulaciones y CNC en servicios puros testeables; `<canvas>` con `ResizeObserver` en componentes.
7. **Calidad:** Español en toda la interfaz, accesible (WCAG AA, teclado completo), responsive (sidebar escritorio / barra inferior móvil), `prefers-reduced-motion`, sin lógica duplicada.

## Reglas de negocio (Normativa V8 y Guía Metodológica V4)
- **Entrega:** Al menos 24 horas antes del primer encuentro (semáforo en *Inicio*).
- **Observaciones:** Diferencias entre lo planificado y ejecutado (causa, efecto, medida) sin identificar estudiantes ni condiciones. Si está vacío al exportar → `"Ninguna"`.
- **Actividades de inicio (4.2):** Ítems 1, 2, 3, 4 y 7 son texto institucional fijo (solo lectura); 5, 6 y 8 son editables semanales.
- **Actividades de desarrollo (4.3):** Hasta 2 técnicas principales del Catálogo A (`A01–A27`). Al elegir una técnica, sus fases y acciones sugeridas se autogeneran editables (avisar antes de sobrescribir texto ya editado). Filas de fases sobrantes (< 5 o sin Técnica 2) quedan vacías.
- **Actividades finales (4.4):** Consolidación `B01–B14` editable; Evaluación con 6 atributos (`Función`, `Modalidad`, `Participación`, `Agente`, `Enfoque`, `Ponderación`); Autoestudio (convertible en Tareas); Posclase y acompañamiento.
- **Estados del plan:** `borrador` | `listo` | `entregado`.
