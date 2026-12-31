from django.db import transaction
from rest_framework import status, viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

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
from .serializers import (
    ActividadEvaluadaSerializer,
    AjustesAppSerializer,
    BloqueSerializer,
    CalificacionSerializer,
    ClaseSerializer,
    CursoSerializer,
    EstudianteSerializer,
    InscripcionSerializer,
    PlanClaseSerializer,
    SyllabusSerializer,
    TareaSerializer,
)


class OwnedModelViewSet(viewsets.ModelViewSet):
    """ViewSet base con aislamiento estricto por docente y lookup por `client_id`."""

    permission_classes = [IsAuthenticated]
    lookup_field = "client_id"
    lookup_value_regex = r"[^/]+"

    def get_queryset(self):
        return self.queryset_model.objects.filter(docente=self.request.user)


class CursoViewSet(OwnedModelViewSet):
    queryset_model = Curso
    serializer_class = CursoSerializer


class BloqueViewSet(OwnedModelViewSet):
    queryset_model = Bloque
    serializer_class = BloqueSerializer


class ClaseViewSet(OwnedModelViewSet):
    queryset_model = Clase
    serializer_class = ClaseSerializer


class EstudianteViewSet(OwnedModelViewSet):
    queryset_model = Estudiante
    serializer_class = EstudianteSerializer


class InscripcionViewSet(OwnedModelViewSet):
    queryset_model = Inscripcion
    serializer_class = InscripcionSerializer


class ActividadEvaluadaViewSet(OwnedModelViewSet):
    queryset_model = ActividadEvaluada
    serializer_class = ActividadEvaluadaSerializer


class CalificacionViewSet(OwnedModelViewSet):
    queryset_model = Calificacion
    serializer_class = CalificacionSerializer


class TareaViewSet(OwnedModelViewSet):
    queryset_model = Tarea
    serializer_class = TareaSerializer


class SyllabusViewSet(OwnedModelViewSet):
    queryset_model = Syllabus
    serializer_class = SyllabusSerializer


class PlanClaseViewSet(OwnedModelViewSet):
    queryset_model = PlanClase
    serializer_class = PlanClaseSerializer


class AjustesAppViewSet(OwnedModelViewSet):
    queryset_model = AjustesApp
    serializer_class = AjustesAppSerializer


class BackupImportView(APIView):
    """Importa un respaldo JSON de Cátedra de forma idempotente (sin duplicar al repetir)."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        data = request.data or {}
        mapping = [
            ("cursos", CursoSerializer),
            ("bloques", BloqueSerializer),
            ("clases", ClaseSerializer),
            ("estudiantes", EstudianteSerializer),
            ("inscripciones", InscripcionSerializer),
            ("actividadesEvaluadas", ActividadEvaluadaSerializer),
            ("calificaciones", CalificacionSerializer),
            ("tareas", TareaSerializer),
            ("syllabi", SyllabusSerializer),
            ("planes", PlanClaseSerializer),
        ]
        summary: dict[str, int] = {}

        with transaction.atomic():
            for key, serializer_cls in mapping:
                items = data.get(key) or []
                if not isinstance(items, list):
                    continue
                count = 0
                for raw in items:
                    ser = serializer_cls(data=raw, context={"request": request})
                    ser.is_valid(raise_exception=True)
                    ser.save()
                    count += 1
                summary[key] = count

            ajustes_raw = data.get("ajustes")
            if isinstance(ajustes_raw, dict):
                ser = AjustesAppSerializer(data=ajustes_raw, context={"request": request})
                ser.is_valid(raise_exception=True)
                ser.save()
                summary["ajustes"] = 1

        return Response({"imported": summary}, status=status.HTTP_200_OK)
