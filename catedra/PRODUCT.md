# PRODUCT.md — Cátedra (ULSA)

> **Borrador inicial** inferido a partir del código existente en `catedra/` y de [`AGENTS.md`](./AGENTS.md). Confirma o ajusta la filosofía de marca y el alcance del rediseño antes de iniciar la implementación.

## Filosofía del producto
Pizarra académica moderna, táctil y precisa, pensada para sesiones de cátedra largas sin fatiga visual.

*(Ajustable: si deseas otra formulación de 1–2 líneas, indícala antes de pasar a implementación.)*

## Qué es y para quién
**Cátedra** es una aplicación Angular 22 standalone para docentes de la **Universidad Tecnológica La Salle (ULSA), León, Nicaragua**. Unifica en un solo espacio de trabajo:
- **Operación docente diaria:** *Inicio* (`/inicio`), *Mis clases* (`/clases`), *Horario* (`/horario`), *Tareas* (`/tareas`).
- **Planificación didáctica (Normativa V8 / Guía Metodológica V4):** *Planes semanales* (`/planificacion/planes`), *Sílabus* (`/planificacion/syllabus`), *Repertorio V4* (`/planificacion/repertorio`, 27 técnicas A, 113 fases, 14 actividades B) y exportación `.docx` con `docxtemplater` + `pizzip`.
- **Aula y laboratorio:** *Proyector* (`/proyector` con pantalla completa, pizarra, overlay `<canvas>`, GeoGebra y calculadora) y *Laboratorio* (`/laboratorio`).
- **Configuración y respaldo:** *Ajustes* (`/ajustes`) con persistencia local en **IndexedDB (Dexie)**, migración automática de `localStorage` (`catedra.*`), respaldo JSON y control de tema/acento/densidad/animaciones.

## Principios y restricciones de negocio
1. **Arquitectura:** Angular 22, standalone components, Signals, `@if`/`@for`/`@switch`, `loadComponent`, `ChangeDetectionStrategy.OnPush`, `inject()`.
2. **Estado y datos:** Stores con Signals (`ClasesStore`, `PlanesStore`, `SyllabusStore`, `AjustesStore`, `TareasStore`) detrás de repositorios `*Repository` listos para backend FastAPI futuro.
3. **Fuente única:** `repertorio.v4.json` es la única fuente de técnicas y fases; respetar advertencias (ej. `A24` acciones vacías).
4. **Matemática y exportación:** Sin `new Function` ni `with(Math)`; parser seguro + KaTeX. Plantilla Word oficial preservada.
5. **Idioma y accesibilidad:** 100% español en la UI, WCAG AA, teclado completo, `prefers-reduced-motion` y toggle `no-anim` en *Ajustes*.

## Modo de superficie principal
- **Operate:** Toda la app es una herramienta de trabajo docente; la legibilidad prolongada, la escaneabilidad, la precisión táctil y el contraste superan a los efectos decorativos.
