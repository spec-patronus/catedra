from rest_framework import serializers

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


class OwnedSerializer(serializers.ModelSerializer):
    """Mapea `client_id` ↔ `id` en JSON y asigna `docente` automáticamente."""

    id = serializers.CharField(source="client_id", max_length=255)

    def create(self, validated_data):
        docente = self.context["request"].user
        client_id = validated_data.pop("client_id")
        obj, _ = self.Meta.model.objects.update_or_create(
            docente=docente,
            client_id=client_id,
            defaults=validated_data,
        )
        return obj


class CursoSerializer(OwnedSerializer):
    anioAcademico = serializers.IntegerField(source="anio_academico", required=False)
    anioCarrera = serializers.IntegerField(source="anio_carrera", required=False, allow_null=True)
    temaActual = serializers.CharField(source="tema_actual", required=False, allow_blank=True)
    syllabusId = serializers.CharField(source="syllabus_id", required=False, allow_null=True, allow_blank=True)
    classroomId = serializers.CharField(source="classroom_id", required=False, allow_null=True, allow_blank=True)
    aulaClassroom = serializers.CharField(source="aula_classroom", required=False, allow_blank=True)
    encabezadoClassroom = serializers.CharField(source="encabezado_classroom", required=False, allow_blank=True)
    descripcionClassroom = serializers.CharField(source="descripcion_classroom", required=False, allow_blank=True)
    classroomState = serializers.CharField(source="classroom_state", required=False, allow_blank=True)
    classroomLink = serializers.CharField(source="classroom_link", required=False, allow_blank=True)
    classroomUpdatedAt = serializers.CharField(source="classroom_updated_at", required=False, allow_blank=True)
    classroomLastSyncAt = serializers.CharField(source="classroom_last_sync_at", required=False, allow_blank=True)
    classroomSnapshot = serializers.JSONField(source="classroom_snapshot", required=False)
    legacyClaseIds = serializers.JSONField(source="legacy_clase_ids", required=False)
    configuracionNotas = serializers.JSONField(source="configuracion_notas", required=False)

    class Meta:
        model = Curso
        fields = [
            "id",
            "asignatura",
            "grupo",
            "anioAcademico",
            "modalidad",
            "regimen",
            "carrera",
            "anioCarrera",
            "temaActual",
            "descripcion",
            "color",
            "favorita",
            "archivada",
            "nota",
            "custom",
            "temario",
            "materiales",
            "syllabusId",
            "classroomId",
            "aulaClassroom",
            "encabezadoClassroom",
            "descripcionClassroom",
            "classroomState",
            "classroomLink",
            "classroomUpdatedAt",
            "classroomLastSyncAt",
            "classroomSnapshot",
            "legacyClaseIds",
            "configuracionNotas",
        ]


class BloqueSerializer(OwnedSerializer):
    cursoId = serializers.CharField(source="curso_id")

    class Meta:
        model = Bloque
        fields = ["id", "cursoId", "dia", "horario", "aula"]


class ClaseSerializer(OwnedSerializer):
    temaActual = serializers.CharField(source="tema_actual", required=False, allow_blank=True)
    syllabusId = serializers.CharField(source="syllabus_id", required=False, allow_null=True, allow_blank=True)
    anioAcademico = serializers.IntegerField(source="anio_academico", required=False, allow_null=True)
    anioCarrera = serializers.IntegerField(source="anio_carrera", required=False, allow_null=True)

    class Meta:
        model = Clase
        fields = [
            "id",
            "dia",
            "horario",
            "asignatura",
            "grupo",
            "aula",
            "temaActual",
            "descripcion",
            "color",
            "favorita",
            "archivada",
            "nota",
            "custom",
            "temario",
            "materiales",
            "syllabusId",
            "anioAcademico",
            "modalidad",
            "regimen",
            "carrera",
            "anioCarrera",
        ]


class EstudianteSerializer(OwnedSerializer):
    classroomUserId = serializers.CharField(
        source="classroom_user_id", required=False, allow_null=True, allow_blank=True
    )
    createdAt = serializers.CharField(source="created_at", required=False, allow_blank=True)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = Estudiante
        fields = [
            "id",
            "carnet",
            "nombres",
            "apellidos",
            "correo",
            "activo",
            "classroomUserId",
            "createdAt",
            "updatedAt",
        ]


class InscripcionSerializer(OwnedSerializer):
    cursoId = serializers.CharField(source="curso_id")
    estudianteId = serializers.CharField(source="estudiante_id")
    fechaInscripcion = serializers.CharField(source="fecha_inscripcion", required=False, allow_blank=True)

    class Meta:
        model = Inscripcion
        fields = ["id", "cursoId", "estudianteId", "estado", "fechaInscripcion"]


class ActividadEvaluadaSerializer(OwnedSerializer):
    cursoId = serializers.CharField(source="curso_id")
    corteId = serializers.CharField(source="corte_id")
    puntajeMaximo = serializers.FloatField(source="puntaje_maximo")
    tareaId = serializers.CharField(source="tarea_id", required=False, allow_null=True, allow_blank=True)
    classroomCourseWorkId = serializers.CharField(
        source="classroom_course_work_id", required=False, allow_null=True, allow_blank=True
    )
    creadaPorApp = serializers.BooleanField(source="creada_por_app", required=False)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = ActividadEvaluada
        fields = [
            "id",
            "cursoId",
            "corteId",
            "titulo",
            "puntajeMaximo",
            "ponderacion",
            "fecha",
            "tareaId",
            "classroomCourseWorkId",
            "creadaPorApp",
            "updatedAt",
        ]


class CalificacionSerializer(OwnedSerializer):
    actividadId = serializers.CharField(source="actividad_id")
    estudianteId = serializers.CharField(source="estudiante_id")
    cursoId = serializers.CharField(source="curso_id")
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = Calificacion
        fields = [
            "id",
            "actividadId",
            "estudianteId",
            "cursoId",
            "puntaje",
            "estado",
            "comentario",
            "updatedAt",
        ]


class TareaSerializer(OwnedSerializer):
    claseId = serializers.CharField(source="clase_id", required=False, allow_blank=True)
    fechaEntrega = serializers.CharField(source="fecha_entrega", required=False, allow_blank=True)
    origenPlanId = serializers.CharField(
        source="origen_plan_id", required=False, allow_null=True, allow_blank=True
    )

    class Meta:
        model = Tarea
        fields = [
            "id",
            "claseId",
            "titulo",
            "fechaEntrega",
            "tipo",
            "prioridad",
            "completada",
            "origenPlanId",
        ]


class SyllabusSerializer(OwnedSerializer):
    bibliografiaBasica = serializers.JSONField(source="bibliografia_basica", required=False)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = Syllabus
        fields = [
            "id",
            "asignatura",
            "codigo",
            "carreras",
            "regimen",
            "modalidad",
            "bibliografiaBasica",
            "unidades",
            "updatedAt",
        ]


class PlanClaseSerializer(OwnedSerializer):
    claseId = serializers.CharField(source="clase_id", required=False, allow_blank=True)
    syllabusId = serializers.CharField(source="syllabus_id", required=False, allow_null=True, allow_blank=True)
    fechaPrimerEncuentro = serializers.CharField(
        source="fecha_primer_encuentro", required=False, allow_blank=True
    )
    unidadIndex = serializers.IntegerField(source="unidad_index", required=False)
    unidadTitulo = serializers.CharField(source="unidad_titulo", required=False, allow_blank=True)
    fechaDesde = serializers.CharField(source="fecha_desde", required=False, allow_blank=True)
    fechaHasta = serializers.CharField(source="fecha_hasta", required=False, allow_blank=True)
    frecuenciaSemanal = serializers.CharField(
        source="frecuencia_semanal", required=False, allow_blank=True
    )
    recursosDidacticos = serializers.CharField(
        source="recursos_didacticos", required=False, allow_blank=True
    )
    inicio5Retroalimentacion = serializers.CharField(
        source="inicio5_retroalimentacion", required=False, allow_blank=True
    )
    inicio6SaberesPrevios = serializers.CharField(
        source="inicio6_saberes_previos", required=False, allow_blank=True
    )
    inicio8Transversalizacion = serializers.CharField(
        source="inicio8_transversalizacion", required=False, allow_blank=True
    )
    tecnicasComplementariasInicio = serializers.JSONField(
        source="tecnicas_complementarias_inicio", required=False
    )
    tecnicasDesarrollo = serializers.JSONField(source="tecnicas_desarrollo", required=False)
    encuentrosDiferenciados = serializers.JSONField(
        source="encuentros_diferenciados", required=False
    )
    cierreCodigo = serializers.CharField(source="cierre_codigo", required=False, allow_blank=True)
    cierreDescripcion = serializers.CharField(
        source="cierre_descripcion", required=False, allow_blank=True
    )
    ajustesMetodologicos = serializers.CharField(
        source="ajustes_metodologicos", required=False, allow_blank=True
    )
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = PlanClase
        fields = [
            "id",
            "claseId",
            "syllabusId",
            "estado",
            "fechaPrimerEncuentro",
            "asignatura",
            "unidadIndex",
            "unidadTitulo",
            "semana",
            "materiales",
            "facilitador",
            "carreras",
            "regimen",
            "modalidad",
            "fechaDesde",
            "fechaHasta",
            "frecuenciaSemanal",
            "contenidos",
            "objetivos",
            "recursosDidacticos",
            "inicio5Retroalimentacion",
            "inicio6SaberesPrevios",
            "inicio8Transversalizacion",
            "tecnicasComplementariasInicio",
            "tecnicasDesarrollo",
            "encuentrosDiferenciados",
            "evaluacion",
            "cierreCodigo",
            "cierreDescripcion",
            "autoestudio",
            "postclase",
            "ajustesMetodologicos",
            "observaciones",
            "bibliografia",
            "updatedAt",
        ]


class AjustesAppSerializer(OwnedSerializer):
    patternMotion = serializers.BooleanField(source="pattern_motion", required=False)
    migradoLocalStorage = serializers.BooleanField(
        source="migrado_local_storage", required=False
    )

    class Meta:
        model = AjustesApp
        fields = [
            "id",
            "theme",
            "accent",
            "density",
            "animations",
            "pattern",
            "patternMotion",
            "migradoLocalStorage",
        ]
