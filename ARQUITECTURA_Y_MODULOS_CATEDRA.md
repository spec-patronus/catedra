# Documentación Técnica Completa — Cátedra (ULSA)

> Documento exhaustivo de arquitectura, módulos, modelos de datos, servicios, persistencia, sistema de diseño, normativa institucional e interconexiones de la aplicación **Cátedra** (`c:\Users\HP\Documents\WhiteBoard-ULSA\catedra`).

---

## 1. ¿Para qué sirve la aplicación?

**Cátedra** es una aplicación web *single-page* (SPA) desarrollada en **Angular 22** (componentes *standalone* y *Signals*) orientada a docentes de la **Universidad Tecnológica La Salle (ULSA), León, Nicaragua**.

Su objetivo es unificar en un único espacio de trabajo *local-first* (con persistencia en **IndexedDB** mediante Dexie y arquitectura lista para conectar un backend **FastAPI/Python** futuro) tres grandes áreas del quehacer docente:

1. **Operación docente diaria:**
   - Panel de control ejecutivo con indicadores, alertas de plazo (Art. 20), gráficos de carga semanal y avance del temario (`/inicio`).
   - Gestión académica de asignaturas organizadas por año académico, modalidad (*Diurna / Cuatrimestre* y *Semipresencial Sabatino / Trimestre*), carrera, año de carrera e historial (`/clases`).
   - Calendario semanal interactivo de lunes a sábado filtrado por modalidad, año y carrera (`/horario`).
   - Gestión de tareas, exámenes, proyectos, lecturas y laboratorios con prioridades, estados, vencimientos y vinculación por clase (`/tareas`).

2. **Planificación didáctica institucional (Normativa V8 y Guía Metodológica V4):**
   - Gestión de **Sílabus / Microplanificación** por asignatura y unidad con generación directa de planes semanales (`/planificacion/syllabus`).
   - Editor completo de **Planes de Clase Semanales** con guardado automático, validación normativa en tiempo real, gestión de recursos por semana, autogeneración de fases desde el Repertorio V4, conversión de autoestudio a tareas y exportación a Word (`.docx`) (`/planificacion/planes`).
   - Consulta filtrable del **Repertorio Institucional V4** como fuente única de verdad: **27 técnicas principales (Catálogo A, 113 fases)**, **14 actividades de cierre (Catálogo B)** y **5 técnicas complementarias de inicio** (`/planificacion/repertorio`).

3. **Impartición en aula y laboratorio científico:**
   - **Proyector / Pizarra interactiva** con selector de asignatura y semana, proyector de recursos (pizarra en blanco, documentos base y recursos semanales), overlay `<canvas>` (cursor, láser, rastro, pluma, borrador), controles de video simulados, pantalla completa, guía interactiva de fases del plan, calculadora multimodo y graficadora **GeoGebra-style 1D/2D/3D** integrada (`/proyector`).
   - **Laboratorio científico y de ingeniería** con graficadora 1D/2D/3D (áreas y volúmenes translúcidos), integración numérica (Riemann vs. Simpson), simulación de difusión de calor 2D, intérprete de código CNC G/M con trayectoria XY, conversor de unidades y catálogo de materiales de ingeniería (`/laboratorio`).

Adicionalmente, cuenta con un módulo de **Ajustes** (`/ajustes`) —actualmente accesible por URL directa pero comentado en el menú lateral— para controlar tema, color de acento, densidad, patrón de fondo, animaciones, exportación/importación de respaldos JSON, migración desde `localStorage` y restablecimiento de datos de fábrica.

---

## 2. Stack Tecnológico y Dependencias

Definido en `catedra/package.json` y `catedra/angular.json`:

| Categoría | Paquete / Herramienta | Versión | Uso en la app |
|---|---|---|---|
| Framework | `@angular/core`, `@angular/common`, `@angular/forms`, `@angular/router`, `@angular/platform-browser`, `@angular/compiler` | `^22.1.0` | Núcleo SPA, standalone components, Signals, `@if/@for/@switch`, `loadComponent`, `ReactiveFormsModule`, `provideAppInitializer`. |
| UI / Material | `@angular/material`, `@angular/cdk` | `^22.3.4` | Base de tematización Material M3 (`_material-theme.scss`) mapeada a tokens CSS propios. |
| Persistencia local | `dexie` | `^4.4.7` | Wrapper tipado sobre **IndexedDB** (`CatedraDB`). |
| Exportación Word | `docxtemplater` (`^3.71.3`) + `pizzip` (`^3.3.0`) | `^3.71.3` / `^3.3.0` | Generación de archivos `.docx` en cliente a partir de plantilla XML OpenXML. |
| Motor matemático | `mathjs` (`^15.3.0`) + `katex` (`^0.19.1`) | `^15.3.0` / `^0.19.1` | Evaluación segura de expresiones (sin `new Function` ni `with(Math)`) y renderizado de fórmulas LaTeX. |
| Reactividad aux. | `rxjs` | `~7.8.0` | Usado puntualmente con `Router.events`, `route.queryParamMap`, `debounceTime` y `takeUntilDestroyed`. |
| Tipado / Build | `typescript` (`~6.0.2`), `@angular/build` (`^22.1.8`), `@angular/cli` (`^22.1.8`) | — | Compilador y bundler basado en esbuild. |
| Testing | `vitest` (`^4.0.8`), `jsdom` (`^28.0.0`) | — | Pruebas unitarias de servicios y validadores (`ng test`). |
| Formato | `prettier` (`^3.8.1`) | — | Formateo de código. |

### Scripts NPM (`catedra/package.json`)
- `npm start` (`ng serve`): servidor de desarrollo en `http://localhost:4200/`.
- `npm run build` (`ng build`): compilación de producción hacia `dist/` (presupuesto inicial: warning `500kB`, error `1MB`; estilos por componente: warning `8kB`, error `12kB`).
- `npm run watch` (`ng build --watch --configuration development`): compilación continua en modo desarrollo.
- `npm test` (`ng test`): ejecución de pruebas unitarias con Vitest.

---

## 3. Estructura Completa del Repositorio

```text
WhiteBoard-ULSA/
├── PROMPT_Y_ARQUITECTURA_Catedra_Angular.md   # Especificación inicial de arquitectura
├── ARQUITECTURA_Y_MODULOS_CATEDRA.md          # Este documento
├── docs/referencia/                           # Fuentes institucionales y prototipos HTML
│   ├── Cátedra · Planificación de clases.html
│   ├── CátedraPro-mejorado-1.html
│   ├── GUÍA METODOLÓGICA PARA LA PLANIFICACIÓN DIDÁCTICA_V4 (2).pdf
│   ├── Matemática I  IMS.pdf
│   ├── Repertorio de Técnicas de Aprendizaje y Actividades de Consolidación_V4.pdf
│   └── repertorio.v4.json
└── catedra/                                   # Aplicación Angular 22
    ├── AGENTS.md                              # Reglas fijas de arquitectura y negocio
    ├── PRODUCT.md                             # Filosofía y alcance del producto
    ├── DESIGN.md                              # Sistema de diseño (Neumorfismo + Glassmorfismo)
    ├── README.md                              # Guía estándar Angular CLI
    ├── angular.json / package.json / tsconfig*.json
    ├── public/
    │   ├── favicon.ico
    │   └── assets/data/repertorio.v4.json     # Fuente única del Repertorio V4
    └── src/
        ├── index.html
        ├── main.ts                            # Bootstrap de Angular
        ├── styles.scss                        # Estilos globales y patrones de fondo
        ├── styles/
        │   ├── _tokens.scss                   # Tokens de color, neumorfismo, vidrio y densidad
        │   └── _material-theme.scss           # Integración Material M3 con tokens propios
        └── app/
            ├── app.ts                         # Componente raíz (<router-outlet />)
            ├── app.config.ts                  # Providers, repositorios y app initializer
            ├── app.routes.ts                  # Mapa de rutas lazy dentro de Shell
            ├── layout/
            │   ├── tema.service.ts            # Signals de tema, acento, densidad, patrón y animaciones
            │   └── shell/shell.ts             # Layout principal (sidebar, topbar, móvil)
            ├── core/
            │   ├── models/                    # Tipos e interfaces de dominio
            │   │   ├── index.ts
            │   │   ├── ajustes.model.ts
            │   │   ├── clase.model.ts
            │   │   ├── plan-clase.model.ts
            │   │   ├── repertorio.model.ts
            │   │   ├── syllabus.model.ts
            │   │   └── tarea.model.ts
            │   ├── repositories/              # Abstracción de persistencia
            │   │   ├── repository.interfaces.ts
            │   │   ├── repository.tokens.ts
            │   │   ├── dexie.db.ts
            │   │   ├── dexie.repositories.ts
            │   │   └── http-stub.repositories.ts
            │   ├── services/                  # Stores reactivos + servicios puros de negocio
            │   │   ├── ajustes.store.ts
            │   │   ├── clases.store.ts
            │   │   ├── tareas.store.ts
            │   │   ├── syllabus.store.ts
            │   │   ├── planes.store.ts
            │   │   ├── migracion-localstorage.service.ts
            │   │   ├── seed-data.ts
            │   │   ├── repertorio.service.ts (+ .spec.ts)
            │   │   ├── export-docx.service.ts
            │   │   ├── math-engine.service.ts (+ .spec.ts)
            │   │   └── lab-logic.service.ts (+ .spec.ts)
            │   └── validators/
            │       └── normativa.validators.ts (+ .spec.ts)
            ├── shared/
            │   ├── components/geogebra-grapher/
            │   │   ├── geogebra-grapher.ts
            │   │   └── geogebra-grapher.scss
            │   └── ui/
            │       ├── index.ts
            │       ├── ui-card/ui-card.ts
            │       ├── ui-chip/ui-chip.ts
            │       ├── ui-dialog/ui-dialog.ts
            │       ├── ui-drawer/ui-drawer.ts
            │       ├── ui-icon/ui-icon.ts
            │       ├── ui-progress-ring/ui-progress-ring.ts
            │       ├── ui-segmented/ui-segmented.ts
            │       └── ui-state-banner/ui-state-banner.ts
            └── features/
                ├── inicio/inicio.page.ts
                ├── clases/clases.page.ts
                ├── horario/horario.page.ts
                ├── tareas/tareas.page.ts
                ├── planificacion/
                │   ├── planes/planes.page.ts
                │   ├── syllabus/syllabus.page.ts
                │   └── repertorio/repertorio.page.ts
                ├── proyector/
                │   ├── proyector.page.ts
                │   └── proyector.page.scss
                ├── laboratorio/laboratorio.page.ts
                └── ajustes/ajustes.page.ts
```

---

## 4. Arquitectura General y Flujo de Capas

### 4.1 Diagrama de capas

```mermaid
flowchart TD
    UI["Features / Páginas Lazy<br/>(inicio, clases, horario, tareas, planes, syllabus, repertorio, proyector, laboratorio, ajustes)"]
    SH["Shared<br/>(shared/ui + GeogebraGrapher)"]
    LY["Layout<br/>(Shell + TemaService)"]
    ST["Stores con Signals<br/>(ClasesStore, TareasStore, SyllabusStore, PlanesStore, AjustesStore)"]
    SV["Servicios de Dominio y Validadores<br/>(RepertorioService, ExportDocxService, MathEngineService, LabLogicService, normativa.validators)"]
    TK["InjectionTokens<br/>(CLASES/TAREAS/SYLLABUS/PLANES/AJUSTES_REPOSITORY)"]
    DX["Dexie Repositories<br/>(Implementación activa - IndexedDB)"]
    HT["HTTP Stub Repositories<br/>(Preparados para FastAPI futuro)"]
    DB[("IndexedDB: CatedraDB")]
    JSON[("public/assets/data/repertorio.v4.json")]

    UI --> SH
    UI --> ST
    UI --> SV
    LY --> ST
    SH --> SV
    ST --> TK
    TK --> DX
    TK -.-> HT
    DX --> DB
    SV --> JSON
```

### 4.2 Ciclo de arranque (`src/app/app.config.ts`)

1. `bootstrapApplication(App, appConfig)` en `main.ts`.
2. Se registran:
   - `provideBrowserGlobalErrorListeners()`
   - `provideRouter(routes)`
   - `...provideRepositories()` (conecta cada `InjectionToken` a su implementación `Dexie*Repository`)
   - `provideAppInitializer(...)`, que ejecuta de forma secuencial y luego paralela:
     1. `await migracion.inicializarYMigrar()` — asegura semillas en IndexedDB (y migra `localStorage` `catedra.*` si aún no se ha migrado).
     2. `await Promise.all([ajustes.load(), clases.load(), tareas.load(), syllabus.load(), planes.load()])` — hidrata todos los stores en memoria con Signals antes de renderizar la interfaz.

### 4.3 Tabla de rutas (`src/app/app.routes.ts`)

Todas las rutas funcionales se renderizan dentro del layout `Shell` y usan carga diferida (`loadComponent`):

| Ruta | Componente | Acceso en menú | Query Params soportados |
|---|---|---|---|
| `/` | Redirige a `/inicio` | — | — |
| `/inicio` | `InicioPage` | Principal → Inicio | — |
| `/clases` | `ClasesPage` | Principal → Mis clases | — |
| `/horario` | `HorarioPage` | Principal → Horario | — |
| `/tareas` | `TareasPage` | Principal → Tareas | — |
| `/planificacion/planes` | `PlanesPage` | Planificación → Planes | `?planId=<id>`, `?claseId=<id>` |
| `/planificacion/syllabus` | `SyllabusPage` | Planificación → Sílabus | — |
| `/planificacion/repertorio` | `RepertorioPage` | Planificación → Repertorio | — |
| `/proyector` | `ProyectorPage` | Aula y Lab → Proyector | `?claseId=<id>`, `?planId=<id>` |
| `/laboratorio` | `LaboratorioPage` | Aula y Lab → Laboratorio | — |
| `/ajustes` | `AjustesPage` | *Comentado en menú lateral* (ruta activa) | — |
| `/**` | Redirige a `/inicio` | — | — |

---

## 5. Capa de Layout y Sistema de Diseño

### 5.1 `Shell` (`src/app/layout/shell/shell.ts`)
Contenedor global de la aplicación con adaptación escritorio/tablet/móvil:
- **Sidebar colapsable (escritorio):** ancho `220px` (colapsada `72px`), marca **Cátedra · ULSA · León**, tres grupos de navegación (`Principal`, `Planificación`, `Aula y Lab`) con íconos neumórficos y pie de barra con selector cíclico de tema (`Auto` → `Claro` → `Oscuro`). El grupo `Sistema` (`Ajustes`) está comentado temporalmente en el arreglo `groups`, aunque la ruta `/ajustes` sigue activa.
- **Topbar (escritorio):**
  - Botón para colapsar/expandir sidebar.
  - Título dinámico de la ruta actual (`currentTitle()`).
  - **Pill de clase relevante (`claseRelevante`):** consulta `ClasesStore.activas()` para el día actual; si hay una clase en curso muestra `En curso · <asignatura>` (verde `--ok`), si hay una próxima muestra `<horaInicio> · <asignatura>`; enlaza a `/proyector?claseId=<id>`.
  - **Pill de urgentes (`urgentesCount`):** suma los planes con semáforo `bad` (`< 24 h`) de `PlanesStore` + tareas vencidas de `TareasStore`; enlaza a `/inicio`.
  - Acceso rápido iconográfico a `/proyector` (se oculta si ya estás en `/proyector`).
  - Fecha corta en formato `es-NI`.
- **Modo móvil (`≤ 760px`):**
  - Header superior compacto con marca, toggle de tema y botón de menú.
  - Barra inferior fija de 5 columnas: `Inicio`, `Clases`, `Planes`, `Proyector` y `Más` (abre `mob-drawer` con todos los grupos).

### 5.2 `TemaService` (`src/app/layout/tema.service.ts`)
Servicio `providedIn: 'root'` basado en Signals y `effect()` que manipula el DOM reactivamente:
- `theme`: `'auto' | 'light' | 'dark'` → atributo `data-theme` en `<html>`.
- `accent`: `string` → sobrescribe `--ac` en `<html>`.
  - Paleta `ACCENT_SWATCHES`: Verde Bosque (predeterminado), Pino Oscuro (`#144530`), Esmeralda (`#1F7A52`), Salvia (`#3F8267`), Jade (`#2B8F6F`), Oliva Botánico (`#4D7C52`).
- `density`: `'comfortable' | 'compact'` → clase `body.compact`.
- `animations`: `boolean` → clase `body.no-anim`.
- `pattern`: `'dots' | 'grid' | 'diagonal' | 'hex' | 'waves' | 'clean'` → atributo `data-pattern`.
- `patternMotion`: `boolean` → atributo `data-pattern-motion` (`'on' | 'off'`).
- Exporta `CLASS_PALETTE` (8 tonos botánicos/verdes) usados para colorear tarjetas y badges de clases.

### 5.3 Tokens CSS y Material M3 (`src/styles/_tokens.scss`, `src/styles/_material-theme.scss`)
- **Tema claro y oscuro** (con soporte `prefers-color-scheme: dark` cuando `theme === 'auto'`).
- **Paleta base actual en código:** acento verde bosque ULSA (`--ac: #1B5E42` en claro, `#2E855C` en oscuro; `--ac2: #4B8E6C` / `#8FD4B0`), fondo menta/salvia muy suave (`--bg: #EBF3EE` / `#0A140F`), estados semánticos `--ok`, `--warn`, `--bad`.
- **Fusión Neumorfismo + Glassmorfismo:**
  - Capa base táctil con sombras neumórficas suaves (`--neu-shadow-raised`, `--neu-shadow-sm`, `--neu-shadow-inset`).
  - Capas flotantes con vidrio controlado (`--glass-bg`, `--glass-bg-strong`, `--glass-border`, `--glass-blur`, `--glass-blur-sm`).
  - Fallback obligatorio `@supports not (backdrop-filter: blur(1px))`.
  - Respeta `@media (prefers-reduced-motion: reduce)` y `body.no-anim`.
- **Tipografía:** `Bricolage Grotesque` (UI) y pila monoespaciada (`--mono`).
- **Radios:** `--r: 12px`, `--r-lg: 18px`, `--r-full: 999px`.
- **Mapeo Material M3:** las variables `--mat-sys-*` apuntan directamente a los tokens propios, estilizando también `.mat-mdc-dialog-container` y `.mat-mdc-menu-panel`.

---

## 6. Modelos de Datos (`src/app/core/models/`)

Reexportados desde `core/models/index.ts`:

### 6.1 `Clase` (`clase.model.ts`)
- Tipos: `DiaSemana = 1 | 2 | 3 | 4 | 5 | 6`, `ModalidadClase = 'Presencial' | 'Semipresencial'`, `RegimenClase = 'IC' | 'IIC' | 'IIIC' | 'IT' | 'IIT' | 'IIIT' | 'IVT'`, `AnioCarrera = 1..5`, `TipoMaterial = 'PDF' | 'PPT' | 'DOC' | 'IMG' | 'LINK' | '3D' | 'STL' | 'STEP' | 'VID' | 'XLS' | 'PIZ'`.
- Interfaces:
  - `MaterialItem`: `{ id, tipo, nombre, url? }`.
  - `TemaItem`: `{ id, titulo, descripcion?, hecho, actual?, unidadNumero? }`.
  - `Clase`: `{ id, dia, horario, asignatura, grupo, aula, temaActual, descripcion, color, favorita, archivada, nota, custom?, temario, materiales, syllabusId?, anioAcademico?, modalidad?, regimen?, carrera?, anioCarrera? }`.
- Constantes y helpers: `DIAS_LABEL`, `REGIMENES_POR_MODALIDAD` (`Presencial` → cuatrimestres `IC..IIIC`; `Semipresencial` → trimestres `IT..IVT`), `REGIMEN_LABEL`, `REGIMEN_CORTO`, `CARRERAS_SUGERIDAS`, `formatAnioCarrera()`, `formatRegimenLabel()`, `formatPeriodoCorto()`, `formatPeriodoLargo()`, `normalizeClase()` (retrocompatibilidad para registros sin campos organizativos, infiriendo carrera y año desde el prefijo/número del grupo y modalidad según si es sábado).

### 6.2 `PlanClase` (`plan-clase.model.ts`)
- Tipos: `EstadoPlan = 'borrador' | 'listo' | 'entregado'`, `RegimenAcademico`, `ModalidadPlan`.
- Sub-interfaces:
  - `FasePlan`: `{ orden, nombre, accionDocente, participacionEstudiantes, tiempoMin?, recursos?, evidencia? }`.
  - `TecnicaPlan`: `{ codigo, nombre, fases: FasePlan[] }` (hasta 2 técnicas del Catálogo A).
  - `EvaluacionPlan`: `{ funcion, modalidad, participacion, agente, enfoque, ponderacion }` (6 atributos normativos).
  - `TecnicaComplementariaInicio`: `{ nombre, descripcionBreve }`.
  - `EncuentroDiferenciado`: `{ numero, secuencia, tiempoMin, recursos }`.
- `PlanClase`: incluye vínculo a `claseId`, `syllabusId?`, `estado`, `semana?`, `materiales?: MaterialItem[]`, `fechaPrimerEncuentro` (para semáforo 24 h), datos generales (asignatura, unidad, facilitador, carreras, régimen, modalidad, fechas `desde/hasta`, frecuencia), `contenidos[]`, `objetivos[]`, `recursosDidacticos`, campos editables de inicio (`inicio5Retroalimentacion`, `inicio6SaberesPrevios`, `inicio8Transversalizacion`), `tecnicasComplementariasInicio[]`, `tecnicasDesarrollo[]`, `encuentrosDiferenciados[]`, `evaluacion`, `cierreCodigo` (`B01–B14`), `cierreDescripcion`, `autoestudio[]`, `postclase[]`, `ajustesMetodologicos` (Art. 76), `observaciones` (Art. 21), `bibliografia` (APA 7.ª), `updatedAt`.

### 6.3 `Syllabus` (`syllabus.model.ts`)
- `MicroplanSemana`: `{ semana, unidadNumero, contenidos[], objetivos[], tecnicaSugerida?, evaluacionSugerida? }`.
- `UnidadSyllabus`: `{ numero, titulo, horasPresenciales, horasIndependientes, contenidos[], objetivos[], semanas[] }`.
- `Syllabus`: `{ id, asignatura, codigo?, carreras, regimen, modalidad, bibliografiaBasica[], unidades[], updatedAt }`.

### 6.4 `Tarea` (`tarea.model.ts`)
- Tipos: `TipoTarea = 'Tarea' | 'Examen' | 'Proyecto' | 'Lectura' | 'Laboratorio'`, `PrioridadTarea = 'alta' | 'media' | 'baja'`.
- `Tarea`: `{ id, claseId, titulo, fechaEntrega (ISO YYYY-MM-DD), tipo, prioridad, completada, origenPlanId? }`.

### 6.5 `RepertorioV4` (`repertorio.model.ts`)
- `TecnicaRepertorioA`: `{ id, codigo, nombre, pagina, categoria, descripcionProposito, fuentes[], procesosCognitivos, condiciones, fases[], evidencias, adaptaciones, advertencias[] }`.
- `ActividadCierreB`: `{ id, codigo, nombre, descripcion, bloomOrientativo, propositoCierre, fuentes[], rolDocente, rolEstudiantes, tiempo: { minutos, detalle }, evidenciaRetroalimentacion, adaptaciones }`.
- `RepertorioV4`: `{ meta, reglasUso, tecnicasComplementariasInicio[], catalogoA[], catalogoB[] }`.

### 6.6 `AjustesApp` y `UiState` (`ajustes.model.ts`)
- `AjustesApp`: `{ id: 'app', theme, accent, density, animations, pattern?, patternMotion?, migradoLocalStorage }`.
- `UiState`: tipos definidos para persistir filtros/vistas de clases y tareas (disponible para futuras mejoras).

---

## 7. Capa de Persistencia (`src/app/core/repositories/`)

Patrón **Repository + InjectionTokens** para desacoplar la lógica de la fuente de datos:

- **Interfaces (`repository.interfaces.ts`):** `ClasesRepository`, `TareasRepository`, `SyllabusRepository`, `PlanesRepository`, `AjustesRepository`.
- **Tokens DI (`repository.tokens.ts`):** `CLASES_REPOSITORY`, `TAREAS_REPOSITORY`, `SYLLABUS_REPOSITORY`, `PLANES_REPOSITORY`, `AJUSTES_REPOSITORY` + función `provideRepositories()`.
- **Base de datos Dexie (`dexie.db.ts`):** `CatedraDatabase` (`'CatedraDB'`, versión 1) con 5 tablas:
  - `clases`: `'id, dia, asignatura, grupo, archivada, favorita'`
  - `tareas`: `'id, claseId, fechaEntrega, completada, tipo'`
  - `syllabi`: `'id, asignatura'`
  - `planes`: `'id, claseId, syllabusId, estado, fechaPrimerEncuentro'`
  - `ajustes`: `'id'`
- **Implementación activa (`dexie.repositories.ts`):** `DexieClasesRepository`, `DexieTareasRepository`, `DexieSyllabusRepository`, `DexiePlanesRepository`, `DexieAjustesRepository`.
- **Stubs futuros (`http-stub.repositories.ts`):** `HttpClasesRepository`, `HttpTareasRepository`, `HttpSyllabusRepository`, `HttpPlanesRepository`, `HttpAjustesRepository` (rechazan con mensaje `"Backend FastAPI aún no conectado..."`). Para migrar a FastAPI solo se reemplaza el `useExisting` en `provideRepositories()`.

---

## 8. Capa de Estado (Stores) y Servicios de Dominio (`src/app/core/services/`)

### 8.1 Stores con Signals
| Store | Estado base (`signal`) | Selectores (`computed`) | Acciones clave |
|---|---|---|---|
| `ClasesStore` | `clases`, `loading` | `activas`, `historial`, `aniosAcademicos`, `carreras`, `progresoPromedio` | `load`, `progresoClase`, `saveClase` (normaliza), `deleteClase`, `toggleFavorita`, `toggleArchivada`, `toggleTemaHecho`, `setTemaActual`, `addTema`, `deleteTema`, `addMaterial`, `deleteMaterial` |
| `TareasStore` | `tareas`, `loading` | `pendientes`, `completadas`, `vencidas`, `paraHoy`, `proximas3Dias` | `load`, `saveTarea`, `toggleCompletada`, `deleteTarea` |
| `SyllabusStore` | `syllabi`, `loading` | — | `load`, `saveSyllabus` (actualiza `updatedAt`), `deleteSyllabus` |
| `PlanesStore` | `planes`, `loading` | `pendientesEntrega` (`estado !== 'entregado'`) | `load`, `savePlan` (actualiza `updatedAt`), `deletePlan`, `semaforoPlazo(plan)` (`ok`/`warn`/`bad`/`none` según plazo de 24 h / 48 h) |
| `AjustesStore` | *(delega en `TemaService`)* | — | `load`, `setTheme`, `setAccent`, `setDensity`, `setAnimations`, `setPattern`, `setPatternMotion` |

### 8.2 Servicios de dominio
- **`RepertorioService` (`repertorio.service.ts`):** importa directamente `public/assets/data/repertorio.v4.json`. Expone `meta`, `reglasUso`, `tecnicasComplementariasInicio` (5), `catalogoA` (**27 técnicas**), `catalogoB` (**14 actividades de cierre**), `totalFasesA` (**113 fases**), `buscarTecnicaA(codigo)` y `buscarCierreB(codigo)`.
  - *Metadata oficial del JSON:* `"Repertorio Institucional de Técnicas de Enseñanza-Aprendizaje y Actividades de Consolidación y Cierre del Aprendizaje (ULSA, 2026)"`, versión `V04`, estado `"Borrador (aprobación pendiente según la ficha del documento)"`.
- **`ExportDocxService` (`export-docx.service.ts`):** usa `PizZip` + `Docxtemplater` para construir el `.docx` del Plan de Clase Semanal (`Plan_Clase_<asignatura>.docx`). Incluye ítems fijos y editables de 4.2, normaliza cada técnica de 4.3 a exactamente 5 filas de fases (las sobrantes quedan vacías según Guía V4), normaliza `observaciones` vacías a `"Ninguna"` (Art. 21) y genera `ajustesMetodologicos` (Art. 76) y bibliografía APA 7.ª. Actualmente construye un `word/document.xml` base mediante `buildBaseTemplateZip()`, documentando que cuando exista `Formato_Plan_de_Clases_2027.docx` en `public/assets/templates/` bastará con cargar ese binario.
- **`MathEngineService` (`math-engine.service.ts`):** wrapper seguro sobre `mathjs.compile()` (prohibido `new Function` y `with(Math)`) con constantes `pi` y `e` inyectadas, más `renderKatexHtml(latex, displayMode)` con KaTeX.
- **`LabLogicService` (`lab-logic.service.ts`):** servicio puro testeable con:
  - `riemannIntegral1D(fn, a, b, n)`: suma de Riemann por punto medio + referencia Simpson 1/3 (`m = 100`) + error absoluto + barras para graficar.
  - `midpointIntegral2D(fn, ax, bx, ay, by, nx, ny)`: volumen numérico bajo superficie $z = f(x, y)$.
  - `parseCncGcode(gcode)`: intérprete de código G/M (`G0`, `G1`, `G2`, `G3`, `G90`, `G91`, `M3/M4`, `M5`, `F`, `X`, `Y`, `I`, `J`), métricas de longitud total, longitud de corte, tiempo estimado y *bounding box*.
  - `convertUnit(cat, from, to, value)` y `getUnitsForCategory(cat)` para 6 magnitudes: `Longitud`, `Presión`, `Fuerza`, `Energía`, `Potencia`, `Temperatura`.
  - Constante `MATERIALES_INGENIERIA`: 10 materiales (Acero AISI 1020, Inox 304, Aluminio 6061-T6, Titanio Ti-6Al-4V, Cobre C11000, Latón C36000, Hierro fundido gris, ABS, Nylon 6/6, Fibra de carbono) con densidad $\rho$, módulo de elasticidad $E$ y límite de fluencia $S_y$.
- **`MigracionLocalStorageService` (`migracion-localstorage.service.ts`):**
  - `inicializarYMigrar()`: carga `SEED_CLASES`, `SEED_TAREAS`, `SEED_SYLLABI`, `SEED_PLANES` si la BD está vacía; si ya existen datos, hace *backfill* incremental de registros semilla faltantes (incluyendo `syl-mat-1`, `semana` y `materiales` en planes semilla).
  - `migrarDesdeLocalStorage()`: importa y fusiona claves heredadas del prototipo HTML: `catedra.cl`, `catedra.x`, `catedra.planes` y `catedra.st`.
  - `exportarJson()`, `importarJson(backup)` y `restablecerDatos()`.

---

## 9. Validadores Normativos (`src/app/core/validators/normativa.validators.ts`)

Implementan las reglas de negocio de la **Normativa V8** y la **Guía Metodológica V4**:

- **Constantes institucionales:**
  - `INICIO_ITEMS_INSTITUCIONALES` (sección 4.2): ítems **1, 2, 3, 4 y 7** son texto fijo de solo lectura (Bienvenida, Asistencia SIGA, Propósito, Recuperación/enlace, Encuadre didáctico); ítems **5, 6 y 8** son editables semanales (Retroalimentación, Saberes previos, Transversalización socioafectiva).
  - `OPCIONES_EVALUACION`: 6 atributos (`funciones`, `modalidades`, `participaciones`, `agentes`, `enfoques`, `ponderaciones`).
  - `OPCIONES_AUTOESTUDIO` (7 opciones) y `OPCIONES_POSTCLASE` (5 opciones).
- **Funciones de validación:**
  - `validarPlazoEntrega(fechaPrimerEncuentro, estado, now)` (**Art. 20**): exige entrega ≥ 24 h antes del primer encuentro (si no está `entregado`).
  - `normalizarObservacionesExport(obs)` (**Art. 21**): vacío → `"Ninguna"`.
  - `contieneIdentificacionIndividual(texto)` (**Art. 21 / 76**): detecta menciones como `"El estudiante Carlos"`, números de `carnet` o diagnósticos asociados a nombres propios.
  - `validarObjetivoInfinitivo(objetivo)` (**Guía V4**): comprueba que la primera palabra termine en `ar`/`er`/`ir` (longitud ≥ 4).
  - `compararAvanceConSyllabus(clase, syllabus)` (**Art. 17**): compara el % de temas completados de la clase contra las semanas dosificadas en el sílabus.
  - `validarPlanNormativa(plan, now)`: orquesta todas las reglas y devuelve `AvisoNormativa[]` (`error` | `warn` | `info`).

---

## 10. Componentes Compartidos (`src/app/shared/`)

### 10.1 Kit `shared/ui/`
Reexportado en `shared/ui/index.ts`:
- `UiCard`: tarjeta neumórfica con banda de cabecera opcional (`accentColor`), proyección `[card-header]`, modo `interactive` y `flush`.
- `UiChip`: badge informativo no interactivo con tonos `neutral | accent | ok | warn | bad`.
- `UiSegmented`: barra de pestañas/filtros seleccionables con ícono, contador opcional y accesibilidad `role="tablist"`.
- `UiProgressRing`: anillo circular SVG de progreso con animación suave y `role="progressbar"`.
- `UiDrawer`: panel lateral derecho con vidrio (`backdrop-filter`), backdrop y cierre con `Escape`.
- `UiDialog`: modal centrado con vidrio, `maxWidth` configurable y cierre con `Escape`.
- `UiStateBanner`: banner para estados `loading | error | empty | info` con `role="status"/"alert"` e ícono giratorio en carga.
- `UiIcon`: sistema propio de íconos SVG inline sanitizados (`DomSanitizer`), con ~70 íconos (`home`, `book`, `calendar`, `clipboard`, `presentation`, `flask`, `laser`, `trail`, `pen`, `eraser`, `calculator`, `chart-line`, `cube`, etc.), variantes `plain | badge` y tonos semánticos.

### 10.2 `GeogebraGrapher` (`shared/components/geogebra-grapher/`)
Componente reutilizado tanto en **Laboratorio** (pestaña Graficadora) como en **Proyector** (calculadora en modo `'g'`):
- **3 modos:** `1d` (recta real con intervalo sombreado $[a, b]$ y detección de raíces), `2d` (plano cartesiano con grilla, múltiples funciones, área bajo o entre $f_1(x)$ y $f_2(x)$ calculada con Simpson), `3d` (proyección rotatoria con *painter's algorithm*, ejes RGB `X/Y/Z`, superficie translúcida, paredes verticales opcionales y volumen numérico con `midpointIntegral2D`).
- Panel lateral de **Álgebra** colapsable para añadir/editar/ocultar/eliminar expresiones, ajustar $a$, $b$ y opacidad.
- `<canvas>` responsive con `ResizeObserver`, `devicePixelRatio`, arrastre (pan en 1D/2D, órbita `yaw/pitch` en 3D) y zoom con rueda.

---

## 11. Descripción Detallada de Cada Módulo Funcional

### 11.1 Inicio (`/inicio` — `InicioPage`)
Tablero ejecutivo diario conectado a `ClasesStore`, `TareasStore` y `PlanesStore`.
- **Saludo y cabecera:** saludo dinámico según hora (`Buenos días/tardes/noches`), fecha en `es-NI` y accesos rápidos a `Proyector`, `Mis clases` y `Plan semanal`.
- **6 KPIs:** Clases hoy, Tareas vencidas, Entregas ≤ 3 días, Planes pendientes (y cuántos `< 24 h`), Avance promedio del temario (con barra), y % de Tareas completadas.
- **Alertas y notificaciones (hasta 5):** combina planes `< 24 h` (`bad`), planes `< 48 h` (`warn`), tareas vencidas (`bad`), entregas de hoy (`warn`) y clase actualmente en curso (`accent`), cada una con botón directo al módulo correspondiente.
- **Distribución de tareas (gráfico de dona SVG):** Vencidas, Para hoy, Pendientes y Completadas con leyenda y porcentajes.
- **Carga docente semanal (gráfico de barras Lun–Sáb):** resalta el día actual.
- **Avance del temario por clase:** hasta 6 clases activas con `UiProgressRing` y barra horizontal coloreada.
- **Clases de hoy:** estado en vivo (`En curso`, `Siguiente`, `Finalizada`) y botón `Dar clase` → `/proyector?claseId=<id>`.
- **Planes por entregar (Art. 20):** semáforo de plazo y enlace `Editar` → `/planificacion/planes?planId=<id>`.
- **Próximas entregas:** hasta 6 tareas pendientes con checkbox directo.

### 11.2 Mis clases (`/clases` — `ClasesPage`)
Centro de gestión de asignaturas conectado a `ClasesStore`, `PlanesStore` y `TareasStore`.
- **Resumen superior:** conteo de clases activas, diurna/cuatrimestre, sabatino/trimestre e historial.
- **Filtros y organización:**
  - Segmentado principal: `Activas`, `Hoy`, `Favoritas`, `Con pendientes`, `Historial`.
  - Búsqueda por asignatura, grupo, aula o carrera.
  - Cajón desplegable de filtros avanzados: Modalidad, Año académico, Período (IC..IVT dependiente de la modalidad), Carrera, Año de carrera (1.º–5.º), Agrupación (`carrera`, `periodo`, `modalidad`, `ninguno`) y Orden (`horario`, `nombre`, `progreso`, `anio`).
  - Conmutador de vista **Tarjetas (`grid`)** ↔ **Lista (`list`)**.
- **Acciones por clase:** marcar favorita, `Dar clase` → `/proyector?claseId=<id>`, `Planificar` → `/planificacion/planes?claseId=<id>` y `Gestionar →` (abre `UiDrawer`).
- **Drawer de gestión (4 pestañas):**
  1. `Planes`: lista de planes semanales de la clase ordenados por semana, semáforo Art. 20, gestión CRUD de **recursos específicos por semana**, botón `Impartir / Proyectar` (`/proyector?claseId=...&planId=...`) y `Editar plan` (`/planificacion/planes?planId=...`).
  2. `Temario`: agregar/eliminar temas, marcar completados y definir el tema actual (recalcula progreso).
  3. `Tareas`: agregar tareas rápidas y marcarlas completadas.
  4. `Resumen`: anillo de progreso, notas rápidas de la clase y gestión de **documentos base** de toda la asignatura.
- **Diálogo "Nueva clase":** formulario reactivo con `datalist` de carreras sugeridas y sincronización automática entre modalidad, régimen (cuatrimestre vs. trimestre) y días permitidos (Lun–Vie vs. Sábado).

### 11.3 Horario (`/horario` — `HorarioPage`)
Vista de calendario semanal (`Lun–Sáb`) conectada a `ClasesStore` y `TareasStore`.
- **Resumen:** encuentros visibles, clases de hoy, grupos y aulas distintas.
- **Filtros:** segmentado por modalidad (`Lun–Sáb`, `Diurna · Cuatrimestre`, `Semipresencial · Sabatino`), año académico y carrera.
- **Columnas dinámicas:** 6 columnas en vista general, 5 en diurna y 1 destacada en sabatino. Resalta visualmente el día actual (`Hoy`) y el sábado (`Sabatino`).
- **Tarjetas de bloque horario:** horario, badge de tareas pendientes o período corto, asignatura, grupo, aula, carrera/año, tema actual y acciones rápidas `Dar clase` y `Planificar`.

### 11.4 Tareas (`/tareas` — `TareasPage`)
Gestor completo de tareas conectado a `TareasStore` y `ClasesStore`.
- **KPIs:** Pendientes, Vencidas, Para hoy (y próximos 3 días), % Completadas.
- **Formulario rápido de creación:** título, clase (auto o específica), fecha de entrega, tipo (`Tarea`, `Examen`, `Proyecto`, `Lectura`, `Laboratorio`) y prioridad (`alta`, `media`, `baja`).
- **Filtros y agrupación:** segmentado (`Pendientes`, `Vencidas`, `Hoy`, `Esta semana`, `Completadas`, `Todas`), búsqueda, filtro por clase, filtro por prioridad, agrupación (`urgencia`, `clase`, `ninguno`) y orden (`fecha`, `prioridad`, `clase`).
- **Acciones por fila:** completar checkbox, ciclar prioridad con un clic (`alta` → `media` → `baja` → `alta`), abrir clase en proyector, eliminar y acción global `Limpiar completadas`.

### 11.5 Planes semanales (`/planificacion/planes` — `PlanesPage`)
El editor didáctico más completo de la app. Conectado a `PlanesStore`, `ClasesStore`, `SyllabusStore`, `TareasStore`, `RepertorioService`, `ExportDocxService` y `normativa.validators`.
- **Sidebar izquierdo sticky:** filtro por clase, lista agrupada por clase/semana, botón `+` para agregar semana a una clase específica y contador de recursos semanales.
- **Barra de editor:** badge de guardado automático (`debounceTime(350)` sobre `form.valueChanges`), contador de recursos, botones `Duplicar`, `Exportar .docx`, `Dar esta clase` (navega a `/proyector?planId=...&claseId=...`) y eliminar.
- **Panel de avisos normativos en vivo:** muestra resultados de `validarPlanNormativa(plan)`.
- **Asistente en 4 pasos (`UiSegmented` + botones `Anterior`/`Siguiente`):**
  1. **Datos y objetivos (`general`):** datos generales (clase asociada, sílabus, estado, semana, asignatura, unidad, facilitador, carreras, régimen, modalidad, fechas `desde/hasta`, 1.er encuentro, frecuencia), contenidos, objetivos y gestor de **recursos específicos de la semana**.
  2. **Inicio (`inicio`):** 4.1 Preparación (ítems 1 y 2 fijos + recursos didácticos editables), 4.2 Inicio (ítems 1, 2, 3, 4 y 7 fijos; 5, 6 y 8 editables) y técnicas complementarias de inicio (nombre + descripción breve sin desglosar fases).
  3. **Desarrollo (`desarrollo`):** hasta **2 técnicas principales del Catálogo A (`A01–A27`)**. Al cambiar técnica se autogeneran sus fases (pidiendo confirmación si ya hay texto escrito), muestra advertencias del repertorio (ej. `A24` acciones vacías, `A26`), permite abrir la ficha completa en un `UiDrawer` lateral y editar cada fase (`accionDocente`, `participacionEstudiantes`).
  4. **Cierre y obs. (`cierre`):** 4.4 A Evaluación (6 atributos), B Consolidación (`B01–B14`, autocompleta descripción), C Autoestudio (con botón **`→ Tarea`** que crea una tarea real en `TareasStore` con `origenPlanId`), D Posclase y acompañamiento, Ajustes metodológicos (Art. 76), Observaciones (Art. 21 + botón **`Comparar avance vs sílabus (Art. 17)`**) y Bibliografía APA 7.ª.

### 11.6 Sílabus (`/planificacion/syllabus` — `SyllabusPage`)
Editor de microplanificación curricular conectado a `SyllabusStore`, `PlanesStore` y `RepertorioService`.
- Lista lateral de sílabus guardados + botón `Nuevo sílabus`.
- Formulario de datos del sílabus (asignatura, código, carreras, régimen, modalidad) con guardado en `change`.
- Gestión de unidades de aprendizaje (`horasPresenciales`, `horasIndependientes`, `contenidos` y `objetivos`).
- Botón **`Generar plan semanal`** en cada unidad: crea un `PlanClase` prellenado con los contenidos, objetivos, bibliografía, técnica `A01` y cierre `B01`, lo guarda y redirige a `/planificacion/planes?planId=<nuevoId>`.

### 11.7 Repertorio V4 (`/planificacion/repertorio` — `RepertorioPage`)
Visor maestro-detalle de solo lectura alimentado únicamente por `RepertorioService` (`repertorio.v4.json`).
- Conmutador `Catálogo A · Técnicas (27)` ↔ `Catálogo B · Cierre (14)` con búsqueda por código, nombre, proceso cognitivo o descripción.
- Ficha completa de técnica A: página, categoría, **advertencias visibles**, propósito, procesos cognitivos (Bloom orientativo), condiciones de aplicación, tabla de fases (`acción del docente` / `participación del estudiantado`), evidencias y adaptaciones.
- Ficha completa de actividad B: tiempo en minutos, Bloom orientativo, descripción, propósito de cierre, rol docente, rol estudiantado, evidencia y adaptaciones.

### 11.8 Proyector (`/proyector` — `ProyectorPage`)
Entorno de clase en vivo conectado a `ClasesStore`, `PlanesStore`, `MathEngineService` y `LabLogicService`.
- **Cabecera de contexto:** selectores de Asignatura/Clase y Plan semanal (prioriza automáticamente una clase con planes vinculados si no viene `?claseId`).
- **Fuentes proyectables unificadas (`materialesDisponibles`):**
  1. `Pizarra en blanco` (`PIZ`)
  2. Recursos específicos de la semana activa (`origen: 'plan'`)
  3. Documentos base de la asignatura (`origen: 'clase'`)
- **Barra de herramientas (`pb`, posicionable arriba/abajo u ocultable):**
  - Menú de archivos proyectables.
  - Herramientas de pizarra sobre `<canvas>` (`Cursor`, `Láser`, `Rastro`, `Pluma`, `Borrar`, selector de color, grosor `1–12 px` y limpiar).
  - Navegación de páginas/archivos (`PDF` = 8 pág. simuladas, `PPT` = 6 diapos. simuladas) y zoom de texto para PDF.
  - Controles de video simulados cuando el recurso es `VID` (play/pause, stop, scrubber, `-10s/+10s`, velocidad `0.5×–2×`, silencio, volumen, repetir).
  - Menú de **Calculadora** (overlay `#cxv` sobre el escenario) con 6 modos: `Sencilla`, `Científica`, `Binaria`, `Hexadecimal`, `Conversión de unidades` y `Gráfica 1D / 2D / 3D` (embebe `GeogebraGrapher` compacto).
  - Menú `Ver` (zoom, barra arriba/abajo, abrir guía, ocultar barra) y **Pantalla completa** (`requestFullscreen()`).
- **Drawer "Guía de clase":** muestra los recursos de la semana (clic para proyectar inmediatamente) y un checklist interactivo de las fases de cada técnica del plan activo con contador de avance.

### 11.9 Laboratorio (`/laboratorio` — `LaboratorioPage`)
Banco de herramientas STEM dividido en 5 pestañas (`UiSegmented`), conectado a `MathEngineService` y `LabLogicService`:
1. **`Graficadora 1D/2D/3D`:** embebe `<app-geogebra-grapher initialMode="2d" />` a pantalla amplia (`580px` de alto).
2. **`Integrales`:** `f(x)`, límites `[a, b]`, deslizador de rectángulos `n (2–100)`, chips de Riemann, Simpson (ref.) y error absoluto `|Δ|`, y gráfico `<canvas>` de los rectángulos bajo la curva.
3. **`Simulaciones`:** difusión de calor 2D sobre malla `48 × 30` (clic/arrastre para aplicar calor, botón `Avanzar difusión` y `Reiniciar placa`).
4. **`CNC G/M`:** editor de código G/M, métricas (longitud de corte, total, tiempo estimado), deslizador de progreso y visualización de trayectoria XY (rápidos `G0` punteados, cortes `G1/G2/G3` continuos).
5. **`Ingeniería`:** conversor de unidades (6 magnitudes) y catálogo filtrable de 10 materiales de ingeniería.

### 11.10 Ajustes (`/ajustes` — `AjustesPage`)
Conectado a `TemaService`, `AjustesStore`, `MigracionLocalStorageService` y todos los stores de dominio.
- **Apariencia:** selector de Tema (`Automático`, `Claro`, `Oscuro`), 6 swatches de color de acento, Densidad (`Cómoda`, `Compacta`), 6 patrones de fondo adaptativos (`Puntos`, `Cuadrícula`, `Diagonal`, `Isométrico`, `Ondas`, `Aurora`), toggle de movimiento suave del patrón y toggle de animaciones/transiciones.
- **Datos y respaldo:**
  - Exportar respaldo JSON (`catedra-datos.json`).
  - Importar respaldo JSON (reemplaza colecciones y recarga todos los stores).
  - Reimportar claves `catedra.*` desde `localStorage`.
  - Restablecer datos de fábrica (restaura semillas).

---

## 12. Cómo Están Conectados los Módulos (Mapa de Flujos)

```mermaid
flowchart LR
    SYL["Sílabus<br/>(/planificacion/syllabus)"] -- "Generar plan semanal<br/>(?planId=...)" --> PLN["Planes Semanales<br/>(/planificacion/planes)"]
    REP["Repertorio V4<br/>(repertorio.v4.json)"] -- "Técnicas A01–A27,<br/>Fases y Cierres B01–B14" --> PLN
    REP -. "Consulta" .-> REPP["Repertorio UI<br/>(/planificacion/repertorio)"]
    PLN -- "Autoestudio → Tarea<br/>(origenPlanId)" --> TAR["Tareas<br/>(/tareas)"]
    PLN -- "Exportar .docx" --> DOCX["ExportDocxService"]
    PLN -- "Dar esta clase<br/>(?planId&claseId)" --> PROY["Proyector<br/>(/proyector)"]
    CLA["Mis Clases<br/>(/clases)"] -- "Planificar<br/>(?claseId=...)" --> PLN
    CLA -- "Dar clase / Proyectar<br/>(?claseId&planId)" --> PROY
    HOR["Horario<br/>(/horario)"] -- "Dar clase<br/>(?claseId=...)" --> PROY
    HOR -- "Planificar<br/>(?claseId=...)" --> PLN
    INI["Inicio<br/>(/inicio)"] -- "Alertas y accesos<br/>(?planId / ?claseId)" --> PLN
    INI --> PROY
    INI --> TAR
    GGB["GeogebraGrapher"] --> PROY
    GGB --> LAB["Laboratorio<br/>(/laboratorio)"]
    SHL["Shell Topbar<br/>(claseRelevante / urgentes)"] --> PROY
    SHL --> INI
    AJU["Ajustes<br/>(/ajustes)"] -- "JSON / Migración / Tema" --> ALL["Todos los Stores y TemaService"]
```

### Flujos clave de punta a punta
1. **Planificación curricular → Ejecución en aula:**
   `Sílabus` (unidad) → `Generar plan semanal` → `Planes` (completa fases del `Repertorio V4`, sube recursos de la semana, valida normativa) → `Dar esta clase` → `Proyector` (proyecta los recursos de esa semana y marca fases en la guía).
2. **Planificación → Seguimiento estudiantil:**
   `Planes` (4.4 C Autoestudio) → `→ Tarea` → `TareasStore` (persiste en IndexedDB con `origenPlanId`) → visible en `Tareas`, `Mis clases` (drawer), `Horario` (badge de pendientes) e `Inicio` (KPIs y dona).
3. **Alertas de cumplimiento (Art. 20):**
   `PlanesStore.semaforoPlazo()` evalúa `fechaPrimerEncuentro` → se refleja en `Shell` (pill rojo de urgentes), `Inicio` (lista de alertas y tabla de planes por entregar), `Mis clases` (drawer de planes) y `Planes` (banner normativo).
4. **Herramientas científicas compartidas:**
   `MathEngineService` + `LabLogicService` + `GeogebraGrapher` se comparten sin duplicación entre `Laboratorio` y `Proyector`.

---

## 13. Datos Semilla (`seed-data.ts`) y Migración

Al primer arranque en un navegador limpio, `MigracionLocalStorageService.inicializarYMigrar()` carga:
- **`DEFAULT_AJUSTES`:** tema `auto`, acento predeterminado, densidad `comfortable`, animaciones `true`, patrón `dots`.
- **`SEED_CLASES`:** 8 bloques de demostración (incluyendo *Matemática I* `IMS-1A` con el temario oficial de 27 temas de `Matemática I IMS.pdf`, *Cálculo I*, *Álgebra lineal*, *Cálculo II*, *Métodos numéricos*, *Ecuaciones diferenciales*, entre otros).
- **`SEED_SYLLABI`:** incluye `syl-mat-1` (4 unidades) y `syl-calc-1`.
- **`SEED_PLANES`:** planes semanales de demostración vinculados a clases y sílabus, enriquecidos con `semana` y `materiales`.
- **`SEED_TAREAS`:** conjunto inicial de tareas vinculadas a clases.

Además, si el usuario tiene datos del prototipo HTML previo en `localStorage`, se importan automáticamente las claves:
- `catedra.cl` → clases personalizadas
- `catedra.x` → colores, favoritas, archivadas, notas, temario, archivos y tareas
- `catedra.planes` → planes semanales heredados
- `catedra.st` → tema, acento, densidad y animaciones

---

## 14. Pruebas Unitarias Existentes

Ejecutadas con **Vitest** (`npm test`):

| Archivo | Qué verifica |
|---|---|
| `core/services/repertorio.service.spec.ts` | Carga exacta de **27 técnicas A**, **113 fases** y **14 actividades B**; preservación de advertencias en `A24` (acciones vacías intencionales) y `A26` (fases `[1,2,3,4]`). |
| `core/validators/normativa.validators.spec.ts` | Normalización de observaciones vacías a `"Ninguna"` (Art. 21), plazo de 24 h (Art. 20), detección de identificación de estudiantes (Art. 21/76), validación de verbo en infinitivo y avisos en plan incompleto. |
| `core/services/math-engine.service.spec.ts` | Evaluación segura con `mathjs`, retorno `null` ante expresiones inválidas y renderizado HTML con KaTeX. |
| `core/services/lab-logic.service.spec.ts` | Integral de Riemann 1D vs. Simpson ($x^2$ en $[0,1] \approx 1/3$), parseo de G-code (`G0/G1/G2` + `cutLength`) y conversión de temperatura y presión. |
| `app.spec.ts` | Prueba base del componente raíz `App`. |

---

## 15. Notas Técnicas y Puntos a Tener en Cuenta

- **Ruta `/ajustes` oculta temporalmente en el menú:** en `shell.ts`, el grupo `Sistema` (`Ajustes`) está comentado en la navegación lateral y móvil, pero la ruta `/ajustes` sigue plenamente operativa si se navega directamente por URL.
- **Plantilla oficial Word:** `ExportDocxService` ya usa `docxtemplater` + `pizzip`, pero genera un XML base interno (`buildBaseTemplateZip()`). Para usar el formato oficial ULSA exacto solo falta colocar `Formato_Plan_de_Clases_2027.docx` etiquetado en `public/assets/templates/` y reemplazar esa función por un `fetch()`.
- **Discrepancia documental de paleta:** `DESIGN.md` documenta el acento azul histórico (`#1F4FD8`), mientras que el código actual en `src/styles/_tokens.scss` y `tema.service.ts` utiliza la paleta **Verde Bosque ULSA** (`#1B5E42` / `#2E855C`).
- **Backend futuro:** toda la capa de repositorios está desacoplada por `InjectionToken` con stubs `Http*Repository` listos para implementar llamadas REST contra FastAPI.
- **Código legado no usado en `LaboratorioPage`:** el componente conserva algunos signals/métodos de la graficadora 2D/3D inline anterior (`expr2d1`, `draw2D`, `draw3D`, etc.), aunque la pestaña `graf` ya renderiza exclusivamente `<app-geogebra-grapher>`.
- **Simulación de vista previa en `ProyectorPage`:** los archivos `PDF`, `PPT` y `VID` actualmente proyectan diapositivas/reproductor simulado (sin lectura binaria de PDF/MP4 reales todavía), mientras que el overlay `<canvas>`, la calculadora multimodo y `GeogebraGrapher` son totalmente interactivos.
- **Estado de `repertorio.v4.json`:** el propio archivo advierte que es un *borrador* extraído automáticamente del PDF V4 y debe revisarse antes de considerarse fuente oficial definitiva.
