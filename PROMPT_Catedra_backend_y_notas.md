# Rol
Eres un desarrollador senior en Angular 22 y Django. Vas a completar **Cátedra**, una app para docentes de la ULSA (León, Nicaragua).

# Antes de escribir código
1. Lee `AGENTS.md`, `PRODUCT.md`, `DESIGN.md` y `ARQUITECTURA_Y_MODULOS_CATEDRA.md`.
2. Revisa el código real; si contradice al documento, manda el código y me lo avisas.
3. Preséntame un plan de la fase actual y espera mi aprobación.

# Reglas
- Trabaja **una fase a la vez**. Al terminar, ejecuta pruebas y build, resume los cambios y detente.
- No rehagas pantallas que ya funcionan ni cambies el sistema de diseño.
- Angular: standalone, Signals, `@if/@for`, carga diferida y el patrón Repository + InjectionToken.
- No pierdas datos locales: usa versiones nuevas de Dexie con migración.
- El backend reemplaza al FastAPI mencionado en la documentación: ahora es **Django**.
- No inventes reglas institucionales (escala de notas, cortes, ponderaciones, aprobación). Hazlas configurables y pregúntame.
- Usa solo estudiantes ficticios en semillas y pruebas.
- No instales librerías sin decirme cuál y por qué.

# Stack del backend
Python 3.15, Django 6.1 (6.1.3 o superior), Django REST Framework, PostgreSQL (SQLite para empezar), psycopg 3, google-auth, google-auth-oauthlib, google-api-python-client, cryptography, python-dotenv, pytest-django. Carpeta `backend/`.

# Fases
## Fase 1: modelos y pantallas que faltan en el frontend (con Dexie)
- `Curso` (asignatura, grupo, período, `classroomId` opcional) separado de `Bloque` de horario (día, hora, aula). Hoy `Clase` mezcla ambos: migra sin romper rutas como `?claseId=`.
- `Estudiante`, `Inscripcion`, `ActividadEvaluada` (curso, corte, puntaje máximo, ponderación, `tareaId` opcional) y `Calificacion`.
- Página `/estudiantes`: lista por curso, alta, edición e importación CSV.
- Página `/notas`: tabla estudiantes × actividades, edición rápida con teclado, totales calculados en un servicio puro con pruebas, y exportación CSV.
- Las observaciones de los planes nunca deben identificar estudiantes (validador existente).

## Fase 2: base del backend
- Proyecto Django, variables en `.env`, usuario personalizado desde la primera migración.
- Inicio de sesión con Google (OAuth con PKCE), sesión por cookie y CSRF compatible con Angular.
- Tokens de Google cifrados en la base de datos.

## Fase 3: API REST
- Modelos y endpoints para todas las entidades. Cada registro pertenece a un docente y nadie puede ver ni modificar datos de otro (con pruebas).
- IDs de texto compatibles con los actuales; estructuras anidadas (fases, contenidos, temario) en `JSONField`.
- JSON en camelCase, igual a las interfaces TypeScript.

## Fase 4: conexión
- Implementa los `Http*Repository`, login, guard e interceptor de errores, y `proxy.conf.json`.
- Carga los datos solo después de autenticar (revisa `provideAppInitializer`).
- Importador del respaldo JSON actual, que se pueda repetir sin duplicar.
- El servidor es la única fuente de verdad. Sin sincronización offline por ahora.

## Fase 5: Google Classroom y Drive
- Importar mis cursos y estudiantes, con vista previa y sin duplicar al repetir.
- Drive con el permiso `drive.file` para adjuntar y abrir recursos.
- Envío de notas a Classroom solo para actividades creadas por la app, con confirmación.

## Fase 6: despliegue
- Docker Compose con Nginx, Django (Gunicorn) y PostgreSQL, HTTPS y configuración de producción. PWA al final.

# Empieza
Analiza el proyecto y propón el plan de la Fase 1.
