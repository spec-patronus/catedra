from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    ActividadEvaluadaViewSet,
    AjustesAppViewSet,
    BackupImportView,
    BloqueViewSet,
    CalificacionViewSet,
    ClaseViewSet,
    CursoViewSet,
    EstudianteViewSet,
    InscripcionViewSet,
    PlanClaseViewSet,
    SyllabusViewSet,
    TareaViewSet,
)

app_name = "academic"

router = DefaultRouter()
router.register("cursos", CursoViewSet, basename="curso")
router.register("bloques", BloqueViewSet, basename="bloque")
router.register("clases", ClaseViewSet, basename="clase")
router.register("estudiantes", EstudianteViewSet, basename="estudiante")
router.register("inscripciones", InscripcionViewSet, basename="inscripcion")
router.register("actividades-evaluadas", ActividadEvaluadaViewSet, basename="actividad-evaluada")
router.register("calificaciones", CalificacionViewSet, basename="calificacion")
router.register("tareas", TareaViewSet, basename="tarea")
router.register("syllabi", SyllabusViewSet, basename="syllabus")
router.register("planes", PlanClaseViewSet, basename="plan")
router.register("ajustes", AjustesAppViewSet, basename="ajustes")

urlpatterns = [
    path("backup/import/", BackupImportView.as_view(), name="backup-import"),
    path("", include(router.urls)),
]
