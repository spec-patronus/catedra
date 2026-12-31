from django.contrib import admin

from .models import (
    ActividadEvaluada,
    AjustesApp,
    Bloque,
    Calificacion,
    Clase,
    Curso,
    Estudiante,
    Inscripcion,
    PlanClase,
    Syllabus,
    Tarea,
)

for model in (
    Curso,
    Bloque,
    Clase,
    Estudiante,
    Inscripcion,
    ActividadEvaluada,
    Calificacion,
    Tarea,
    Syllabus,
    PlanClase,
    AjustesApp,
):
    admin.site.register(model)
