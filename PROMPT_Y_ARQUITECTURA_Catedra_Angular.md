# Cátedra (app unificada) — Prompt y arquitectura del Frontend en Angular

Una sola aplicación Angular que reúne **todo lo de `CátedraPro-mejorado-1.html`** (inicio, mis clases, horario, tareas, proyector, laboratorio, ajustes) **más el planificador de clases** (sílabus, plan de clase semanal, repertorio de técnicas, exportación a Word). Mismo sistema de diseño en todo.

Archivos que acompañan este documento: `repertorio.v4.json` (27 técnicas A, 14 actividades B).

---

## 1. Cómo se conectan los dos mundos

El prototipo ya tiene *clases*, *temario*, *tareas* y *materiales*. El planificador añade *sílabus* y *planes semanales*. Se unen así:

```
Clase (asignatura + grupo + aula + horario)
 ├─ Syllabus (1 por asignatura/periodo)  → microplanificación semanal
 ├─ Planes de clase semanales (N)        → generados desde el sílabus, editables, exportables a .docx
 ├─ Temario + avance                     → el avance se compara con la dosificación del sílabus
 ├─ Tareas                               → pueden crearse desde el autoestudio del plan
 └─ Materiales                           → se ofrecen en el Proyector durante la clase
```

Flujos que la app debe resolver:
- **Horario → Planificar:** desde una clase del horario, botón "Planificar semana" (abre el editor con esa clase).
- **Plan → Proyector:** botón "Dar esta clase": el Proyector muestra la técnica principal con sus fases como guía lateral y deja marcar cada fase como hecha.
- **Plan → Tareas:** los ítems de autoestudio pueden convertirse en tareas con fecha.
- **Inicio:** tarjeta "Planes por entregar" con semáforo de plazo (24 h antes del primer encuentro).
- **Temario ↔ sílabus:** el avance real se compara con lo planificado (art. 17 de la Normativa) y propone nota para Observaciones.

## 2. Decisiones de arquitectura

| Tema | Decisión |
|---|---|
| Framework | Angular estable más reciente: standalone components, **signals**, control flow `@if/@for`, rutas lazy con `loadComponent`, OnPush |
| UI | Angular Material + CDK **sobre un tema propio** que reproduce los tokens del prototipo (ver §4). No usar el aspecto por defecto de Material |
| Estado | Servicios con signals por dominio (`ClasesStore`, `PlanesStore`, `SyllabusStore`, `AjustesStore`). Sin NgRx al inicio |
| Formularios | Reactive Forms tipados; un `FormGroup` por sección del plan; autoguardado con debounce |
| Persistencia (fase 1) | **IndexedDB (Dexie)** detrás de interfaces `*Repository`. Para el backend Python solo se añade `Http*Repository` |
| Migración de datos | Al arrancar, importar las claves `catedra.*` de localStorage del prototipo (clases, tareas, avances, ajustes) y exportar/importar JSON como respaldo |
| Contrato con backend | Interfaces TypeScript en `core/models` pensadas para espejarse en Pydantic; luego, cliente generado desde OpenAPI |
| Repertorio | `assets/data/repertorio.v4.json`, tipado y versionado; nunca se copian técnicas a mano en componentes |
| Exportación Word | Rellenar la **plantilla .docx original** con `docxtemplater` + `pizzip`; no reconstruir el documento con código |
| Matemática | Sustituir el evaluador del prototipo (usa `new Function` + `with(Math)`) por un parser seguro (mathjs o parser propio) y KaTeX para renderizar |
| Gráficos | Componentes con `<canvas>` propios (graficadora 2D/3D, integrales, simulaciones, CNC) con `ResizeObserver`; lógica pura en servicios para poder probarla |
| Pruebas | Vitest o Jest (unitarias: validadores, parser, CNC, repertorio) y Playwright (flujos) |
| Calidad | ESLint, accesibilidad WCAG AA, teclado completo, modo claro/oscuro/automático, `prefers-reduced-motion`, responsive (barra lateral en escritorio, barra inferior en móvil) |

## 3. Estructura de carpetas

```
catedra/
├─ docs/referencia/        ← la carpeta de documentos para Antigravity
│  ├─ prototipos/ CátedraPro-mejorado-1.html, catedra-planificacion.html
│  ├─ Formato_Plan_de_Clases_2027.docx
│  ├─ Repertorio_..._V4.pdf  y  repertorio.v4.json
│  └─ NORMATIVA_..._V8.pdf
├─ AGENTS.md               ← reglas fijas del proyecto (ver §6)
└─ src/app/
   ├─ core/
   │  ├─ models/        clase, tarea, material, syllabus, plan-clase, repertorio, ajustes
   │  ├─ repositories/  interfaces + implementación IndexedDB (+ stub Http)
   │  ├─ services/      repertorio, deadline (plazos), export-docx, migracion-localstorage, math-engine
   │  └─ validators/    normativa.validators.ts
   ├─ shared/           ui/ (tarjeta, chip, anillo de progreso, drawer, diálogo), pipes, directives
   ├─ layout/           shell (menú lateral/inferior), tema
   └─ features/
      ├─ inicio/        KPIs, clases de hoy, entregas, planes por entregar
      ├─ clases/        tarjetas, filtros, detalle (resumen, temario, tareas, materiales, ajustes)
      ├─ horario/       semana + acceso a "Planificar" y "Dar clase"
      ├─ tareas/
      ├─ planificacion/
      │  ├─ syllabus/   microplanificación semanal
      │  ├─ planes/     lista + editor/secciones (datos, contenidos, objetivos, preparación,
      │  │              inicio, desarrollo, finales, observaciones, bibliografía)
      │  └─ repertorio/ explorador de fichas A y B
      ├─ proyector/     pizarra, visor de archivos, calculadora/graficadora, guía de plan
      ├─ laboratorio/   graficas, integrales, simulacion, cnc, ingenieria
      └─ ajustes/       apariencia, datos (exportar/importar/restablecer)
```

## 4. Sistema de diseño único (tomado de `CátedraPro-mejorado-1.html`)

Definir como **CSS custom properties** globales y mapear al tema de Material:

- Colores claro: `--bg #F4F6F9`, `--pn #FFFFFF`, `--ink #0F1B24`, `--mu #5A6B78`, `--ln #D0D8E0`, `--ac #1F4FD8`, `--ac2 #C47A00`, `--gr #E8EEF3`, `--ok #2FA84F`, `--warn #D98A00`, `--bad #E5484D`.
- Colores oscuro: `--bg #0B121A`, `--pn #121C28`, `--ink #E8F0F7`, `--mu #8FA3B5`, `--ln #243444`, `--ac #7BA0FF`, `--ac2 #FFB547`, `--gr #1A2836`.
- Tipografía Bricolage Grotesque; radios 12/18/999 px; sombras suaves; color de acento configurable; densidad cómoda/compacta; paleta de 8 colores por clase.
- Patrones a conservar: tarjetas de clase con encabezado degradado y anillo de progreso, drawer lateral de detalle con pestañas, KPIs, chips de filtro, barra del proyector con menús, teclado matemático.
- Los componentes nuevos del planificador (editor de plan, fases de técnica, ficha del repertorio) **deben usar exactamente los mismos tokens y componentes compartidos**, sin estilos propios paralelos.

## 5. Reglas de la Normativa V8 (validadores y avisos)

1. **Art. 18** — El plan incluye objetivos, contenidos, inicio, desarrollo, cierre, evaluación, recursos, autoestudio, acompañamiento posterior, observaciones y bibliografía. Con varios encuentros, se diferencian secuencia, tiempos y recursos.
2. **Art. 19** — Técnica principal: fases + acciones del docente y participación estudiantil. Técnicas complementarias de inicio: solo nombre y descripción breve. Cierre: elegir actividad B y describirla brevemente.
3. **Art. 20** — Entrega al menos 24 horas antes del primer encuentro.
4. **Art. 21** — Diferencias entre lo planificado y lo ejecutado van en Observaciones (causa, efecto, medida). Si no hay, escribir **"Ninguna"**. No identificar estudiantes ni condiciones.
5. **Art. 17** — Comparar avance real con dosificación del sílabus.
6. **Art. 15 (e)** — El sílabus aporta la microplanificación semanal que prellena el plan.
7. **Art. 76** — Registrar ajustes metodológicos y evaluativos previstos sin identificar condiciones individuales.
8. **Formato 4.2** — Actividades de inicio 1, 2, 3, 4 y 7: texto institucional fijo; 5, 6 y 8: se contextualizan.

## 6. Prompt maestro (pégalo en Antigravity; guarda lo fijo también en `AGENTS.md`)

```
Actúa como arquitecto y desarrollador senior de Angular. Construye el FRONTEND de "Cátedra",
una aplicación ÚNICA para docentes de la Universidad Tecnológica La Salle (ULSA), León,
Nicaragua. El backend (Python/FastAPI) se hará después: hoy todo funciona en el navegador,
pero el código debe quedar listo para conectarlo.

LA APP UNIFICA DOS COSAS EN UN MISMO PRODUCTO Y UN MISMO ESTILO
A) Todo lo que ya hace el prototipo docs/referencia/prototipos/CátedraPro-mejorado-1.html:
   Inicio (KPIs), Mis clases (tarjetas, filtros, detalle con temario/tareas/materiales),
   Horario, Tareas, Proyector (pizarra con láser/rastro/pluma/borrador, visor de archivos,
   calculadora y graficadora en pantalla dividida, video, pantalla completa), Laboratorio
   (graficadora 2D/3D, integrales simples/dobles/triples, simulaciones de calor y flujo,
   simulador de código G/M, conversor de unidades y catálogo de materiales), Ajustes
   (tema, acento, densidad, animaciones, exportar/importar/restablecer).
B) El módulo nuevo de Planificación didáctica: Syllabus, Plan de Clase Semanal (editor y
   generador), Repertorio de técnicas conectado, y exportación a .docx idéntica al formato.
Ambos comparten modelo de datos, navegación, tema y componentes. NO construyas dos apps.

DOCUMENTOS (docs/referencia/): léelos antes de escribir código
- prototipos/*.html: comportamiento y lenguaje visual a conservar y portar.
- Formato_Plan_de_Clases_2027.docx: plantilla oficial; el Word generado debe ser IDÉNTICO.
- repertorio.v4.json (y el PDF de origen): técnicas A01–A27 con fases y acciones; actividades
  de cierre B01–B14. Es la ÚNICA fuente de técnicas y fases.
- NORMATIVA_..._V8.pdf: reglas de planificación (arts. 15–21 y 76).

CONEXIONES OBLIGATORIAS ENTRE MÓDULOS
- Cada Clase tiene Syllabus, Planes semanales, Temario, Tareas y Materiales.
- Horario → "Planificar semana" abre el editor con esa clase. Plan → "Dar clase" abre el
  Proyector con la técnica y sus fases como guía lateral (marcar fases hechas).
- Autoestudio del plan → crear Tareas. Inicio muestra planes por entregar con semáforo (24 h).
- El avance del Temario se compara con la dosificación del sílabus y sugiere una nota para
  Observaciones.

REGLA CLAVE: TÉCNICAS Y FASES CONECTADAS
- Cargar repertorio.v4.json en un RepertorioService tipado (signals).
- En el plan 4.3, al elegir una técnica, sus fases y las acciones del docente y de los
  estudiantes se generan solas y quedan editables. Avisar antes de sobrescribir texto editado.
- Hasta 2 técnicas principales por plan. Técnicas complementarias de inicio: solo nombre y
  descripción breve (lista en tecnicasComplementariasInicio).
- Cierre: elegir B01–B14 y rellenar descripción editable. Mostrar ficha consultable de cada
  técnica (propósito, condiciones, evidencias, adaptaciones).
- Fases con campo "advertencias" en el JSON (A24 tiene acciones vacías a propósito): mostrar
  el aviso y no inventar contenido institucional.

ARQUITECTURA (obligatoria)
- Angular estable más reciente, standalone, signals, @if/@for, rutas lazy, OnPush.
- Angular Material + CDK con TEMA PROPIO basado en los tokens del prototipo (colores claro y
  oscuro, Bricolage Grotesque, radios, sombras, acento configurable, densidad). Todo
  componente, también los del planificador, usa los mismos componentes de shared/ui.
- Estado en servicios con signals por dominio. Reactive Forms tipados. Autoguardado.
- Repositorios por interfaz con IndexedDB (Dexie) ahora y stub HTTP después. Migrar los datos
  del prototipo (claves catedra.* de localStorage) al primer arranque.
- Exportación: ExportDocxService con docxtemplater + pizzip sobre la plantilla oficial.
  Inspecciona el XML de la plantilla (controles de contenido, tablas, listas), propón
  etiquetas, y compara el resultado con el original. Extrae de la plantilla las opciones
  reales de los desplegables; si no puedes, déjalas pendientes y pregúntame.
- Matemática: reemplaza el evaluador con new Function/with(Math) por un parser seguro;
  KaTeX para renderizar. Lógica de graficadora, integrales, CNC y simulación en servicios
  puros con pruebas; los canvas en componentes.
- Corrige los problemas del prototipo al portar: funciones redefinidas en capas (go, openC,
  refresh), clase CSS .mini duplicada, estilos repetidos y reglas contradictorias.
- Accesibilidad WCAG AA, teclado completo, responsive, español. Pruebas unitarias y e2e.

REGLAS DE NEGOCIO (validadores y avisos)
- Entrega al menos 24 h antes del primer encuentro.
- Observaciones vacías al exportar → "Ninguna".
- Inicio 1, 2, 3, 4, 7: texto institucional fijo (de la plantilla, solo lectura); 5, 6, 8 editables.
- Varios encuentros por plan, con secuencia, tiempos y recursos diferenciados.
- Ajustes por condiciones del grupo: texto libre SIN identificar estudiantes ni condiciones.
- Estados del plan: borrador, listo, entregado.

PROCESO
1. NO programes aún. Lee los documentos, resume lo entendido de cada uno, lista dudas y
   entrégame un plan por fases. Espera mi aprobación.
2. Trabaja por fases pequeñas; al final de cada una explica qué hiciste y cómo probarlo.
3. No inventes contenido institucional; márcalo pendiente y pregunta.
4. Usa tus skills de Angular para las convenciones de cada API.
```

## 7. Prompts por fases (uno por vez)

**Fase 0 — Análisis.** "Lee `docs/referencia/`, resume cada documento y propone el plan de fases. No escribas código."

**Fase 1 — Base y sistema de diseño.** "Crea el proyecto, el tema (tokens claro/oscuro, tipografía, acento y densidad configurables), los componentes de `shared/ui` (tarjeta, chip, anillo de progreso, drawer, diálogo) y el shell con menú lateral/inferior y rutas lazy vacías."

**Fase 2 — Modelos, persistencia y migración.** "Define `core/models`, los repositorios con Dexie, el servicio que importa los datos `catedra.*` del prototipo y la exportación/importación JSON."

**Fase 3 — Gestión docente.** "Porta Inicio, Mis clases (con drawer de detalle), Horario y Tareas con la misma apariencia y comportamiento del prototipo."

**Fase 4 — Repertorio.** "Carga `repertorio.v4.json` con `RepertorioService`, pruebas (27 técnicas, 113 fases, 14 actividades de cierre) y el explorador de fichas."

**Fase 5 — Planificación.** "Syllabus, lista y editor de planes por secciones, selector de técnicas que genera fases, validadores de la normativa, generador desde el sílabus y conexiones con Horario, Inicio y Tareas."

**Fase 6 — Exportación idéntica.** "Etiqueta la plantilla, implementa `ExportDocxService` y compara el .docx con el original (render a imágenes). Lista cualquier diferencia."

**Fase 7 — Proyector.** "Porta pizarra, visor de archivos, video y barra de menús; añade el panel 'Dar clase' con las fases del plan."

**Fase 8 — Laboratorio.** "Porta graficadora 2D/3D, integrales, simulaciones, CNC e ingeniería, con parser seguro y pruebas de la lógica."

**Fase 9 — Pulido.** "Pruebas e2e, accesibilidad, rendimiento de canvas, revisión visual claro/oscuro/móvil."

## 8. Pendientes antes de empezar

- Opciones reales de los desplegables del formato Word (función, modalidad, forma de participar, agente, enfoque, ponderación; régimen y frecuencia). No las pude leer del .docx.
- Formato del Syllabus de SIGA Docente (no lo tengo): hasta entonces el sílabus será un modelo propio editable.
- El Repertorio es borrador V04 con aprobación pendiente; por eso va versionado.
- En el PDF del repertorio, A24 repite las acciones de A23 y A26 numera sus fases del 5 al 8; el JSON lo registra en `advertencias`.
- El JSON se generó por extracción automática del PDF: conviene una revisión rápida por muestreo antes de darlo por oficial.
