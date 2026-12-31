# CONTEXTO_CATEDRA.md

> Documento de traspaso verificado contra el código real en disco (`C:\Users\HP\Documents\WhiteBoard-ULSA`) para continuar el desarrollo en un chat nuevo sin perder contexto.
> **Nota de verificación:** En la fecha de creación de este archivo **no existe repositorio `.git`** en la raíz de `WhiteBoard-ULSA`.

---

## 1. Objetivo y stack

**Cátedra** es una aplicación web para docentes de la **Universidad Tecnológica La Salle (ULSA), León, Nicaragua** que unifica:
- Gestión docente diaria (*Inicio*, *Mis clases*, *Horario*, *Tareas*, *Estudiantes*, *Notas*).
- Planificación didáctica institucional (Normativa V8 y Guía Metodológica V4: *Planes*, *Sílabus*, *Repertorio V4*, exportación `.docx`).
- Aula y herramientas STEM (*Proyector*, *Laboratorio*, graficadora 1D/2D/3D).
- Integración con **Google Classroom** y **Google Drive** (`drive.file`).

### Stack real
- **Frontend (`catedra/`):** Angular `22.1`, standalone components, Signals, `@if/@for/@switch`, `loadComponent`, `OnPush`, `inject()`, Angular Material/CDK `22.3`, Dexie `4.4.7` (conservado intacto, ya no es fuente principal), `docxtemplater` + `pizzip`, `mathjs` + `katex`, Vitest `4.0.8`.
- **Backend (`backend/`):** Python `3.15.2` (`.venv/`), Django `6.1.4`, Django REST Framework `3.18.3`, SQLite en desarrollo / PostgreSQL (`psycopg 3.3.11`) listo por `.env`, `google-auth`, `google-auth-oauthlib`, `google-api-python-client`, `cryptography` (Fernet), `python-dotenv`, `pytest-django`.
- **Despliegue (`docker/`):** `docker-compose.yml` con PostgreSQL 17, Django (Gunicorn) y Nginx proxy + SPA fallback.

---

## 2. Estructura de carpetas principal

```text
WhiteBoard-ULSA/
├── .gitignore                        # Ignora .env, client_secret*.json, correos.txt, tokens, db.sqlite3
├── CONTEXTO_CATEDRA.md               # Este archivo
├── ARQUITECTURA_Y_MODULOS_CATEDRA.md # Documentación técnica previa (algunas referencias antiguas a FastAPI)
├── PROMPT_Catedra_backend_y_notas.md # Prompt base de fases
├── docker-compose.yml
├── docker/nginx.conf
├── pyrefly.toml                      # search-path = ["backend"] + intérprete .venv
├── requirements.txt
├── scripts/
│   ├── sembrar_classroom.py          # Script de datos de prueba en Classroom/Drive (ignora secretos en git)
│   ├── client_desktop.json           # Credencial local ignorada (no subir)
│   └── correos.txt                   # Lista local de correos de prueba ignorada (no subir)
├── backend/
│   ├── manage.py / pytest.ini / pyrefly.toml / Dockerfile
│   ├── .env / .env.example / .gitignore / db.sqlite3
│   ├── config/ (settings.py, urls.py, wsgi.py, asgi.py)
│   └── apps/
│       ├── accounts/                 # Docente(AbstractUser), GoogleCredential (Fernet), OAuth PKCE S256, CSRF
│       │   ├── migrations/0001_initial.py
│       │   └── tests/test_auth_phase2.py
│       ├── academic/                 # API REST camelCase con aislamiento por docente + backup/import idempotente
│       │   ├── migrations/0001_initial.py
│       │   ├── migrations/0002_curso_aula_classroom_curso_classroom_last_sync_at_and_more.py
│       │   └── tests/test_api_phase3.py
│       └── integrations/             # Classroom (preview, import, sync, apply-diff, work, people, submissions, announcements) y Drive
│           └── tests/test_integrations_phase5.py
└── catedra/
    ├── AGENTS.md / PRODUCT.md / DESIGN.md
    ├── angular.json                  # serve.options.proxyConfig = "proxy.conf.json"
    ├── proxy.conf.json               # /api -> http://localhost:8000
    └── src/app/
        ├── app.config.ts             # HttpClient + apiErrorInterceptor + provideAppInitializer (carga solo tras sesión)
        ├── app.routes.ts             # authGuard protege Shell; /clases/:id; /login
        ├── core/
        │   ├── guards/auth.guard.ts
        │   ├── interceptors/api-error.interceptor.ts
        │   ├── models/ (curso, clase, estudiante, evaluacion, plan-clase, syllabus, tarea, ajustes, repertorio)
        │   ├── repositories/ (dexie.* conservados intactos; repository.tokens.ts usa Http*Repository)
        │   ├── services/ (auth, classroom-sync, calificaciones-calc, stores con Signals, migracion-localstorage, export-docx, etc.)
        │   └── utils/classroom-date.util.ts (+ .spec.ts)
        ├── layout/shell/ (shell.ts, user-menu.ts)
        ├── shared/ui/ (incluye ui-confirm-dialog.ts)
        └── features/
            ├── login/login.page.ts
            ├── ajustes/ajustes.page.ts          # Botón "Subir respaldo al servidor"
            ├── estudiantes/estudiantes.page.ts  # CRUD + importación CSV
            ├── notas/notas.page.ts              # Tabla estudiantes × actividades + teclado + config + CSV
            ├── clases/
            │   ├── clases.page.ts               # Combina Clases + Cursos sin horario; botón "Importar de Classroom"
            │   ├── classroom-import-dialog.ts   # Vista previa, vincular a curso existente, metadatos ULSA + horario opcional
            │   ├── classroom-sync-bar.ts        # Última actualización, "Actualizar ahora", cursos nuevos, modal de diferencias
            │   ├── clase-detalle.page.ts        # /clases/:id con pestañas y modales modernos
            │   ├── clase-personas-tab.ts        # Docentes, inscritos, invitaciones pendientes, invitar, retirar, cancelar
            │   ├── clase-calificaciones-tab.ts  # Entregas, nota y devolución
            │   └── clase-novedades-tab.ts       # Anuncios (ver, crear borrador, editar, publicar, borrar)
            └── (inicio, horario, tareas, planificacion/{planes,syllabus,repertorio}, proyector, laboratorio)
```

---

## 3. Estado actual: terminado, a medias y sin probar

### Terminado y verificado por pruebas/build
- **Fase 1 (Frontend + Dexie v2):** modelos `Curso`, `Bloque`, `Estudiante`, `Inscripcion`, `ActividadEvaluada`, `Calificacion`, migración Dexie `version(2)`, `/estudiantes`, `/notas`, `CalificacionesCalcService` y pruebas unitarias.
- **Fase 2 (Backend base + OAuth PKCE):** `Docente(AbstractUser)`, `GoogleCredential` cifrado con Fernet, OAuth con Google (`state` + PKCE `S256`), `OAUTHLIB_RELAX_TOKEN_SCOPE=1` (evita `Warning: Scope has changed`), sesión cookie `HttpOnly` + CSRF (`X-CSRFToken`).
- **Fase 3 (API REST aislada por docente):** CRUD en `camelCase` para todas las entidades (`client_id` de texto + `JSONField`), pruebas de aislamiento entre docentes y `POST /api/backup/import/` idempotente.
- **Fase 4 (Conexión Angular → Django):** `Http*Repository` activos en `repository.tokens.ts` (Dexie conservado intacto), `authGuard` en rutas protegidas, `provideAppInitializer` con `inject()` antes del primer `await` (corregido `NG0203`) que carga stores solo después de autenticar, `proxy.conf.json` configurado en `angular.json`, `UserMenu` en barra superior y botón **Subir respaldo al servidor** + recarga de los 8 stores en `/ajustes`.
- **Importación y sincronización de Classroom:**
  - `GET /api/integrations/classroom/preview/` y `POST /api/integrations/classroom/import/` (cursos, estudiantes, tareas `courseWork`; permite vincular a un curso existente y completar carrera, año, período, turno y horario opcional).
  - `POST /api/integrations/classroom/sync/` (solo cursos vinculados, en segundo plano no bloqueante al iniciar sesión; avisa de cursos nuevos sin importarlos solos y reporta conflictos sin sobrescribir) + `POST /api/integrations/classroom/apply-diff/`.
  - Barra `ClassroomSyncBar` con fecha de última actualización, botón **Actualizar ahora**, aviso de cursos nuevos y modal **Revisar diferencias**.
- **Correcciones recientes en `/clases` y `/clases/:id`:**
  - Corrección de `"Lunes · Sin horario"` y `"Aula Sin aula"` (`ubicacionCorta()`).
  - Checkbox **"Actualizar también en Google Classroom"** marcado por defecto cuando el curso está vinculado.
  - Modales de confirmación modernos con `UiConfirmDialog` (sin `window.confirm` en `/clases/:id`).
  - Conversión de fechas/horas `UTC ↔ America/Managua` en listas, modal de detalle, vista previa, tareas importadas y formularios.
- **Página `/clases/:id` con pestañas (backend + frontend + tests con mocks):**
  - *Trabajo en clase* (leer por temas, crear tarea/material, editar, publicar, borrar, adjuntos al crear).
  - *Novedades* (leer, crear borrador, editar, publicar, borrar anuncios).
  - *Personas* (docentes, estudiantes inscritos, invitaciones pendientes, invitar, retirar, cancelar).
  - *Calificaciones* (entregas, nota y devolución).
  - *Planes*, *Temario* y *Resumen* conservados.
- **Infraestructura Docker:** `docker-compose.yml`, `backend/Dockerfile`, `catedra/Dockerfile` y `docker/nginx.conf`.

### A medias / pendiente de completar
- **Permiso en `backend/.env`:** falta agregar `https://www.googleapis.com/auth/classroom.announcements` en `backend/.env` (ya está en `backend/.env.example`) y volver a autorizar con Google para la pestaña *Novedades*.
- **Integración Google Drive en la interfaz:** existe `POST /api/integrations/drive/attach/`, pero aún falta el flujo visual para guardar sílabus, planes y archivos en **`Drive > Cátedra > nombre del curso`** y adjuntarlos desde la app.
- **Publicar curso nuevo en Classroom desde Cátedra:** aún no existe el botón **"Publicar en Classroom"** por curso con vista previa desde `/clases` (actualmente solo se importan/vinculan cursos ya creados en Classroom).
- **Edición completa de *Trabajo en clase* (Siguiente etapa detallada):** falta soportar **Pregunta (respuesta corta y opción múltiple)**, **gestión de Temas (crear/renombrar/borrar)**, **Duplicar elemento** y selector guiado de **enlace de Google Form** para cuestionarios.
- **Git:** no hay `.git` inicializado todavía en `WhiteBoard-ULSA`.

### No probado en vivo con la API real de Google (solo con mocks en pytest)
- Crear/editar/publicar/eliminar **tareas y materiales** reales desde `/clases/:id` con la cuenta personal.
- **Editar curso** sincronizado en Classroom desde `/clases/:id`.
- **Personas**: invitar, retirar estudiante y cancelar invitación en vivo.
- **Calificaciones**: calificar y devolver entregas en vivo (requiere una entrega real en un curso de prueba).
- **Novedades**: leer, crear borrador, editar, publicar y borrar anuncios en vivo.
- **Script `scripts/sembrar_classroom.py`:** la autorización funcionó, pero la primera ejecución falló con `ConnectionResetError [WinError 10054]` al esperar el `input("Escribe SI...")`.
- **Docker Compose / PostgreSQL / HTTPS** de producción.

---

## 4. Cómo arrancar y probar

### Backend (`backend/`)
> Usar siempre el `.venv` de la raíz (Python 3.15), **no** el Python global.

```powershell
cd C:\Users\HP\Documents\WhiteBoard-ULSA\backend
..\.venv\Scripts\python.exe manage.py migrate
..\.venv\Scripts\python.exe manage.py runserver
```

Pruebas del backend:
```powershell
cd C:\Users\HP\Documents\WhiteBoard-ULSA\backend
..\.venv\Scripts\pytest.exe
```
Último resultado verificado: **`19 passed`**.

### Frontend (`catedra/`)
`angular.json` ya incluye `"proxyConfig": "proxy.conf.json"`, así que basta con:
```powershell
cd C:\Users\HP\Documents\WhiteBoard-ULSA\catedra
ng serve -o
```

Pruebas y build del frontend:
```powershell
cd C:\Users\HP\Documents\WhiteBoard-ULSA\catedra
npm test -- --watch=false
npm run build
```
Último resultado verificado: **`8 test files / 26 tests passed`** y **`ng build` exit code 0**.

---

## 5. Configuración de Google (sin valores secretos)

### Variables en `backend/.env` (solo nombres)
- `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`
- `DATABASE_ENGINE`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST`, `POSTGRES_PORT`
- `FRONTEND_URL`, `CSRF_TRUSTED_ORIGINS`, `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`
- `TOKEN_ENCRYPTION_KEY`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GOOGLE_OAUTH_SCOPES`

### Permisos (scopes) en `GOOGLE_OAUTH_SCOPES`
Presentes hoy en `backend/.env` **y** `backend/.env.example`:
- `openid`
- `https://www.googleapis.com/auth/userinfo.email`
- `https://www.googleapis.com/auth/userinfo.profile`
- `https://www.googleapis.com/auth/classroom.courses`
- `https://www.googleapis.com/auth/classroom.rosters`
- `https://www.googleapis.com/auth/classroom.profile.emails`
- `https://www.googleapis.com/auth/classroom.coursework.students`
- `https://www.googleapis.com/auth/classroom.topics`
- `https://www.googleapis.com/auth/classroom.courseworkmaterials`
- `https://www.googleapis.com/auth/drive.file`

Presente solo en `backend/.env.example` (falta añadir en `backend/.env` y reautorizar):
- `https://www.googleapis.com/auth/classroom.announcements`

---

## 6. Decisiones acordadas

- El **servidor Django es la fuente principal** (`Http*Repository`). Dexie se conserva intacto en disco (no borrar datos locales).
- **Primera importación manual**, con vista previa y opción de vincular un curso existente. Después, **actualización automática en segundo plano** al iniciar sesión solo para cursos vinculados, sin bloquear la app y avisando de cursos nuevos sin importarlos solos.
- **No borrar datos** ni sobrescribir ediciones locales o notas sin mostrar diferencias y pedir confirmación.
- **No inventar correos** para estudiantes ficticios.
- Avanzar **una etapa a la vez** y esperar aprobación del usuario tras probar y compilar.
- Las pruebas con Google se hacen con **Gmail personal** y el curso de prueba **`PRUEBA Cátedra`** (sin estudiantes reales).

---

## 7. Errores y limitaciones conocidos

- **Hora UTC → `America/Managua`: ✅ CORREGIDO.**
  - Implementado en `catedra/src/app/core/utils/classroom-date.util.ts` (`utcDueToManaguaDisplay`, `utcDueToManaguaInputs`, `managuaInputsToUtc`) con prueba unitaria (`2027-12-18 05:59 UTC` → `17/12/2027 11:59 p. m.`) y en `backend/apps/integrations/services.py` (`_utc_due_to_managua_date`).
- **Restricción de Google Classroom API (`associatedWithDeveloper`):** Google solo permite editar, calificar, devolver o borrar desde Cátedra elementos creados por la misma app (proyecto OAuth). Lo creado en classroom.google.com o con otro cliente OAuth aparece como **`Solo lectura`** con explicación y enlace **`Abrir en Classroom`**.
- **Warnings de build Angular (no bloqueantes):** tamaño de estilos de componente ligeramente por encima de 8 kB en `shell.ts`, `clases.page.ts` y `proyector.page.scss`, y dependencias CommonJS (`docxtemplater`, `pizzip`, `mathjs`).
- **Pyrefly en `scripts/sembrar_classroom.py`:** falso positivo de análisis estático sobre `Resource.userProfiles` (los métodos de `googleapiclient` se generan en runtime).
- **Sin `.git`:** no hay historial ni ramas de respaldo todavía en esta carpeta.

---

## 8. Siguiente paso (NO ejecutado)

Refinar **Etapa 2 — Menú "Crear" completo en *Trabajo en clase* (`/clases/:id`)**:
- Botón/menú **`Crear`** con opciones:
  1. **Tarea** (`ASSIGNMENT`).
  2. **Pregunta** (`SHORT_ANSWER_QUESTION` de respuesta corta o `MULTIPLE_CHOICE_QUESTION` de opción múltiple con sus opciones).
  3. **Material** (`courseWorkMaterial`).
  4. **Tema** (crear/gestionar temas en Classroom con `classroom.topics`).
  5. **Duplicar** un elemento existente en borrador.
- Permitir adjuntar el **enlace de un Google Form** para cuestionarios (y explicar claramente si es un enlace externo o recurso de Drive).
- **Regla estricta:** solo permitir editar/publicar/borrar lo creado por Cátedra (`associatedWithDeveloper: true`); mostrar todo lo demás como **solo lectura** explicando por qué la API de Classroom lo restringe y ofreciendo **Abrir en Classroom**.
