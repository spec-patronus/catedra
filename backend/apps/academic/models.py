from django.conf import settings
from django.db import models


class OwnedRecord(models.Model):
    """Base abstracta: cada registro pertenece a un docente y usa `client_id` de texto."""

    docente = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="%(class)s_records",
    )
    client_id = models.CharField("ID de cliente", max_length=255)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True
        constraints = [
            models.UniqueConstraint(
                fields=["docente", "client_id"],
                name="uniq_%(class)s_docente_client_id",
            )
        ]


class Curso(OwnedRecord):
    asignatura = models.CharField(max_length=255)
    grupo = models.CharField(max_length=100)
    anio_academico = models.IntegerField(default=2026)
    modalidad = models.CharField(max_length=40, default="Presencial")
    regimen = models.CharField(max_length=20, default="IC")
    carrera = models.CharField(max_length=255, default="General")
    anio_carrera = models.IntegerField(null=True, blank=True)
    tema_actual = models.CharField(max_length=255, blank=True, default="")
    descripcion = models.TextField(blank=True, default="")
    color = models.CharField(max_length=32, default="#1B5E42")
    favorita = models.BooleanField(default=False)
    archivada = models.BooleanField(default=False)
    nota = models.TextField(blank=True, default="")
    custom = models.BooleanField(default=False)
    syllabus_id = models.CharField(max_length=255, blank=True, null=True)
    classroom_id = models.CharField(max_length=255, blank=True, null=True)
    aula_classroom = models.CharField(max_length=100, blank=True, default="")
    encabezado_classroom = models.CharField(max_length=255, blank=True, default="")
    descripcion_classroom = models.TextField(blank=True, default="")
    classroom_state = models.CharField(max_length=40, blank=True, default="")
    classroom_link = models.URLField(max_length=500, blank=True, default="")
    classroom_updated_at = models.CharField(max_length=64, blank=True, default="")
    classroom_last_sync_at = models.CharField(max_length=64, blank=True, default="")
    classroom_snapshot = models.JSONField(default=dict, blank=True)
    temario = models.JSONField(default=list, blank=True)
    materiales = models.JSONField(default=list, blank=True)
    legacy_clase_ids = models.JSONField(default=list, blank=True)
    configuracion_notas = models.JSONField(default=dict, blank=True)

    class Meta(OwnedRecord.Meta):
        verbose_name = "Curso"
        verbose_name_plural = "Cursos"


class Bloque(OwnedRecord):
    curso_id = models.CharField(max_length=255)
    dia = models.PositiveSmallIntegerField(default=1)
    horario = models.CharField(max_length=64)
    aula = models.CharField(max_length=100, blank=True, default="")

    class Meta(OwnedRecord.Meta):
        verbose_name = "Bloque"
        verbose_name_plural = "Bloques"


class Clase(OwnedRecord):
    dia = models.PositiveSmallIntegerField(default=1)
    horario = models.CharField(max_length=64)
    asignatura = models.CharField(max_length=255)
    grupo = models.CharField(max_length=100)
    aula = models.CharField(max_length=100, blank=True, default="")
    tema_actual = models.CharField(max_length=255, blank=True, default="")
    descripcion = models.TextField(blank=True, default="")
    color = models.CharField(max_length=32, default="#1B5E42")
    favorita = models.BooleanField(default=False)
    archivada = models.BooleanField(default=False)
    nota = models.TextField(blank=True, default="")
    custom = models.BooleanField(default=False)
    syllabus_id = models.CharField(max_length=255, blank=True, null=True)
    anio_academico = models.IntegerField(null=True, blank=True)
    modalidad = models.CharField(max_length=40, blank=True, null=True)
    regimen = models.CharField(max_length=20, blank=True, null=True)
    carrera = models.CharField(max_length=255, blank=True, null=True)
    anio_carrera = models.IntegerField(null=True, blank=True)
    temario = models.JSONField(default=list, blank=True)
    materiales = models.JSONField(default=list, blank=True)

    class Meta(OwnedRecord.Meta):
        verbose_name = "Clase"
        verbose_name_plural = "Clases"


class Estudiante(OwnedRecord):
    carnet = models.CharField(max_length=100, blank=True, null=True)
    nombres = models.CharField(max_length=255)
    apellidos = models.CharField(max_length=255)
    correo = models.EmailField(blank=True, null=True)
    activo = models.BooleanField(default=True)
    classroom_user_id = models.CharField(max_length=255, blank=True, null=True)
    created_at = models.CharField(max_length=64, blank=True, default="")

    class Meta(OwnedRecord.Meta):
        verbose_name = "Estudiante"
        verbose_name_plural = "Estudiantes"


class Inscripcion(OwnedRecord):
    curso_id = models.CharField(max_length=255)
    estudiante_id = models.CharField(max_length=255)
    estado = models.CharField(max_length=32, default="activo")
    fecha_inscripcion = models.CharField(max_length=32, blank=True, default="")

    class Meta(OwnedRecord.Meta):
        verbose_name = "Inscripción"
        verbose_name_plural = "Inscripciones"


class ActividadEvaluada(OwnedRecord):
    curso_id = models.CharField(max_length=255)
    corte_id = models.CharField(max_length=100)
    titulo = models.CharField(max_length=255)
    puntaje_maximo = models.FloatField(default=100.0)
    ponderacion = models.FloatField(default=0.0)
    fecha = models.CharField(max_length=32, blank=True, null=True)
    tarea_id = models.CharField(max_length=255, blank=True, null=True)
    classroom_course_work_id = models.CharField(max_length=255, blank=True, null=True)
    creada_por_app = models.BooleanField(default=True)

    class Meta(OwnedRecord.Meta):
        verbose_name = "Actividad evaluada"
        verbose_name_plural = "Actividades evaluadas"


class Calificacion(OwnedRecord):
    actividad_id = models.CharField(max_length=255)
    estudiante_id = models.CharField(max_length=255)
    curso_id = models.CharField(max_length=255)
    puntaje = models.FloatField(null=True, blank=True)
    estado = models.CharField(max_length=32, default="pendiente")
    comentario = models.TextField(blank=True, null=True)

    class Meta(OwnedRecord.Meta):
        verbose_name = "Calificación"
        verbose_name_plural = "Calificaciones"


class Tarea(OwnedRecord):
    clase_id = models.CharField(max_length=255, blank=True, default="")
    titulo = models.CharField(max_length=255)
    fecha_entrega = models.CharField(max_length=32, blank=True, default="")
    tipo = models.CharField(max_length=40, default="Tarea")
    prioridad = models.CharField(max_length=20, default="media")
    completada = models.BooleanField(default=False)
    origen_plan_id = models.CharField(max_length=255, blank=True, null=True)

    class Meta(OwnedRecord.Meta):
        verbose_name = "Tarea"
        verbose_name_plural = "Tareas"


class Syllabus(OwnedRecord):
    asignatura = models.CharField(max_length=255)
    codigo = models.CharField(max_length=100, blank=True, null=True)
    carreras = models.CharField(max_length=255, blank=True, default="")
    regimen = models.CharField(max_length=20, default="IC")
    modalidad = models.CharField(max_length=40, default="Presencial")
    bibliografia_basica = models.JSONField(default=list, blank=True)
    unidades = models.JSONField(default=list, blank=True)

    class Meta(OwnedRecord.Meta):
        verbose_name = "Sílabus"
        verbose_name_plural = "Sílabus"


class PlanClase(OwnedRecord):
    clase_id = models.CharField(max_length=255, blank=True, default="")
    syllabus_id = models.CharField(max_length=255, blank=True, null=True)
    estado = models.CharField(max_length=32, default="borrador")
    fecha_primer_encuentro = models.CharField(max_length=64, blank=True, default="")
    asignatura = models.CharField(max_length=255, blank=True, default="")
    unidad_index = models.IntegerField(default=0)
    unidad_titulo = models.CharField(max_length=255, blank=True, default="")
    semana = models.IntegerField(null=True, blank=True)
    materiales = models.JSONField(default=list, blank=True)
    facilitador = models.CharField(max_length=255, blank=True, default="")
    carreras = models.CharField(max_length=255, blank=True, default="")
    regimen = models.CharField(max_length=20, default="IC")
    modalidad = models.CharField(max_length=40, default="Presencial")
    fecha_desde = models.CharField(max_length=32, blank=True, default="")
    fecha_hasta = models.CharField(max_length=32, blank=True, default="")
    frecuencia_semanal = models.CharField(max_length=100, blank=True, default="")
    contenidos = models.JSONField(default=list, blank=True)
    objetivos = models.JSONField(default=list, blank=True)
    recursos_didacticos = models.TextField(blank=True, default="")
    inicio5_retroalimentacion = models.TextField(blank=True, default="")
    inicio6_saberes_previos = models.TextField(blank=True, default="")
    inicio8_transversalizacion = models.TextField(blank=True, default="")
    tecnicas_complementarias_inicio = models.JSONField(default=list, blank=True)
    tecnicas_desarrollo = models.JSONField(default=list, blank=True)
    encuentros_diferenciados = models.JSONField(default=list, blank=True)
    evaluacion = models.JSONField(default=dict, blank=True)
    cierre_codigo = models.CharField(max_length=20, blank=True, default="B01")
    cierre_descripcion = models.TextField(blank=True, default="")
    autoestudio = models.JSONField(default=list, blank=True)
    postclase = models.JSONField(default=list, blank=True)
    ajustes_metodologicos = models.TextField(blank=True, default="")
    observaciones = models.TextField(blank=True, default="")
    bibliografia = models.TextField(blank=True, default="")

    class Meta(OwnedRecord.Meta):
        verbose_name = "Plan de clase"
        verbose_name_plural = "Planes de clase"


class AjustesApp(OwnedRecord):
    theme = models.CharField(max_length=20, default="auto")
    accent = models.CharField(max_length=32, blank=True, default="")
    density = models.CharField(max_length=20, default="comfortable")
    animations = models.BooleanField(default=True)
    pattern = models.CharField(max_length=32, blank=True, default="dots")
    pattern_motion = models.BooleanField(default=False)
    migrado_local_storage = models.BooleanField(default=False)

    class Meta(OwnedRecord.Meta):
        verbose_name = "Ajustes"
        verbose_name_plural = "Ajustes"
