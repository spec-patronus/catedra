from django.db import transaction
from django.utils import timezone
from googleapiclient.errors import HttpError
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.academic.models import (
    ActividadEvaluada,
    Bloque,
    Calificacion,
    Curso,
    Estudiante,
    Inscripcion,
    Tarea,
)

from .services import (
    DRIVE_FILE_SCOPE,
    create_classroom_announcement,
    create_classroom_work_item,
    delete_classroom_announcement,
    delete_classroom_invitation,
    delete_classroom_work_item,
    fetch_classroom_announcements,
    fetch_classroom_courses_and_students,
    fetch_classroom_people,
    fetch_classroom_submissions,
    fetch_classroom_work,
    get_drive_file_metadata,
    grade_classroom_submission,
    invite_classroom_person,
    push_grade_to_classroom,
    remove_classroom_student,
    return_classroom_submission,
    update_classroom_announcement,
    update_classroom_course,
    update_classroom_work_item,
)

SYNC_FIELD_MAP = [
    ("asignatura", "asignatura", "Nombre"),
    ("grupo", "grupo", "Sección / Grupo"),
    ("aula_classroom", "aulaClassroom", "Aula (Classroom)"),
    ("encabezado_classroom", "encabezadoClassroom", "Encabezado"),
    ("descripcion_classroom", "descripcionClassroom", "Descripción"),
    ("classroom_state", "classroomState", "Estado"),
    ("classroom_link", "classroomLink", "Enlace"),
]


def _extract_remote_course_fields(c: dict) -> dict[str, str]:
    encabezado = str(c.get("descriptionHeading") or c.get("descripcion") or "")
    return {
        "asignatura": str(c.get("asignatura") or ""),
        "grupo": str(c.get("grupo") or ""),
        "aulaClassroom": str(c.get("room") or c.get("aulaClassroom") or ""),
        "encabezadoClassroom": encabezado,
        "descripcionClassroom": str(c.get("description") or c.get("descripcionClassroom") or ""),
        "classroomState": str(c.get("courseState") or c.get("classroomState") or ""),
        "classroomLink": str(c.get("alternateLink") or c.get("classroomLink") or ""),
    }


def _import_students_and_tasks(docente, curso: Curso, c: dict) -> tuple[int, int, int, int]:
    creados_est = 0
    creadas_ins = 0
    creadas_tareas = 0
    creadas_actividades = 0

    for s in c.get("estudiantes", []):
        uid = str(s.get("classroomUserId", "")).strip()
        if not uid:
            continue
        est_client_id = f"est-cr-{uid}"
        est, e_created = Estudiante.objects.update_or_create(
            docente=docente,
            client_id=est_client_id,
            defaults={
                "classroom_user_id": uid,
                "nombres": s.get("nombres", ""),
                "apellidos": s.get("apellidos", ""),
                "correo": s.get("correo") or None,
                "activo": True,
            },
        )
        if e_created:
            creados_est += 1

        _, i_created = Inscripcion.objects.update_or_create(
            docente=docente,
            client_id=f"ins-{curso.client_id}-{est.client_id}",
            defaults={
                "curso_id": curso.client_id,
                "estudiante_id": est.client_id,
                "estado": "activo",
            },
        )
        if i_created:
            creadas_ins += 1

    for t in c.get("tareas", []):
        cw_id = str(t.get("classroomCourseWorkId", "")).strip()
        if not cw_id:
            continue
        titulo = t.get("titulo", "Tarea sin título")
        fecha = t.get("fechaEntrega", "") or ""
        puntaje_max = float(t.get("puntajeMaximo", 100) or 100)

        _, t_created = Tarea.objects.update_or_create(
            docente=docente,
            client_id=f"tar-cr-{cw_id}",
            defaults={
                "clase_id": curso.client_id,
                "titulo": titulo,
                "fecha_entrega": fecha,
                "tipo": "Tarea",
                "prioridad": "media",
            },
        )
        if t_created:
            creadas_tareas += 1

        # No sobrescribe notas ni actividades creadas por Cátedra
        _, a_created = ActividadEvaluada.objects.get_or_create(
            docente=docente,
            client_id=f"act-cr-{cw_id}",
            defaults={
                "curso_id": curso.client_id,
                "corte_id": "corte-1",
                "titulo": titulo,
                "puntaje_maximo": puntaje_max,
                "ponderacion": 0.0,
                "fecha": fecha or None,
                "tarea_id": f"tar-cr-{cw_id}",
                "classroom_course_work_id": cw_id,
                "creada_por_app": False,
            },
        )
        if a_created:
            creadas_actividades += 1

    return creados_est, creadas_ins, creadas_tareas, creadas_actividades


def _format_google_http_error(exc: HttpError) -> tuple[str, int]:
    status_code = getattr(exc.resp, "status", 400) or 400
    reason = str(getattr(exc, "reason", "") or exc)
    if status_code in (401, 403):
        return (
            "Google rechazó el acceso a Classroom. Verifica que tu sesión tenga los permisos "
            "de Classroom y Drive (vuelve a iniciar sesión con Google para reautorizar). "
            f"Detalle: {reason}",
            status.HTTP_403_FORBIDDEN,
        )
    return (f"Error al consultar Google Classroom: {reason}", status.HTTP_502_BAD_GATEWAY)


class ClassroomPreviewView(APIView):
    """Vista previa de cursos, estudiantes y tareas de Classroom (marca ya vinculados)."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        try:
            remote_courses = fetch_classroom_courses_and_students(request.user)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except HttpError as exc:
            msg, code = _format_google_http_error(exc)
            return Response({"detail": msg, "needsReauth": code == 403}, status=code)

        linked_map = {
            c.classroom_id: c.client_id
            for c in Curso.objects.filter(docente=request.user, classroom_id__isnull=False)
            if c.classroom_id
        }
        existing_students = set(
            Estudiante.objects.filter(
                docente=request.user, classroom_user_id__isnull=False
            ).values_list("classroom_user_id", flat=True)
        )
        existing_cw = set(
            ActividadEvaluada.objects.filter(
                docente=request.user, classroom_course_work_id__isnull=False
            ).values_list("classroom_course_work_id", flat=True)
        )

        preview = []
        for c in remote_courses:
            cid = c["classroomId"]
            preview.append(
                {
                    **c,
                    "yaImportado": cid in linked_map,
                    "linkedCursoId": linked_map.get(cid),
                    "estudiantes": [
                        {
                            **s,
                            "yaImportado": s["classroomUserId"] in existing_students,
                        }
                        for s in c.get("estudiantes", [])
                    ],
                    "tareas": [
                        {
                            **t,
                            "yaImportado": t["classroomCourseWorkId"] in existing_cw,
                        }
                        for t in c.get("tareas", [])
                    ],
                }
            )
        return Response({"courses": preview})


class ClassroomImportView(APIView):
    """Importa cursos nuevos o los vincula a cursos existentes sin duplicar ni perder datos locales."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        courses_payload = request.data.get("courses") or []
        if not isinstance(courses_payload, list) or len(courses_payload) == 0:
            return Response(
                {"detail": "Selecciona al menos un curso para importar."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now_iso = timezone.now().isoformat()
        creados_cursos = 0
        vinculados_cursos = 0
        creados_est = 0
        creadas_ins = 0
        creadas_tareas = 0
        creadas_actividades = 0

        with transaction.atomic():
            for c in courses_payload:
                cid = str(c.get("classroomId", "")).strip()
                if not cid:
                    continue

                remote = _extract_remote_course_fields(c)
                existing_curso_id = str(c.get("existingCursoId") or "").strip()
                catedra_meta = c.get("catedra") or {}

                curso = None
                if existing_curso_id:
                    curso = Curso.objects.filter(
                        docente=request.user, client_id=existing_curso_id
                    ).first()

                if curso is not None:
                    # Vincular curso existente SIN sobrescribir sus campos propios de Cátedra
                    curso.classroom_id = cid
                    curso.aula_classroom = remote["aulaClassroom"]
                    curso.encabezado_classroom = remote["encabezadoClassroom"]
                    curso.descripcion_classroom = remote["descripcionClassroom"]
                    curso.classroom_state = remote["classroomState"]
                    curso.classroom_link = remote["classroomLink"]
                    curso.classroom_updated_at = str(c.get("updateTime") or "")
                    curso.classroom_last_sync_at = now_iso
                    curso.classroom_snapshot = {
                        **remote,
                        "asignatura": curso.asignatura,
                        "grupo": curso.grupo,
                    }
                    curso.save()
                    vinculados_cursos += 1
                else:
                    curso_client_id = f"cur-cr-{cid}"
                    defaults = {
                        "classroom_id": cid,
                        "asignatura": remote["asignatura"] or "Curso Classroom",
                        "grupo": remote["grupo"],
                        "aula_classroom": remote["aulaClassroom"],
                        "encabezado_classroom": remote["encabezadoClassroom"],
                        "descripcion_classroom": remote["descripcionClassroom"],
                        "descripcion": remote["encabezadoClassroom"] or remote["descripcionClassroom"],
                        "classroom_state": remote["classroomState"],
                        "classroom_link": remote["classroomLink"],
                        "classroom_updated_at": str(c.get("updateTime") or ""),
                        "classroom_last_sync_at": now_iso,
                        "classroom_snapshot": remote,
                    }
                    if catedra_meta.get("carrera"):
                        defaults["carrera"] = str(catedra_meta["carrera"])
                    if catedra_meta.get("anioCarrera"):
                        defaults["anio_carrera"] = int(catedra_meta["anioCarrera"])
                    if catedra_meta.get("anioAcademico"):
                        defaults["anio_academico"] = int(catedra_meta["anioAcademico"])
                    if catedra_meta.get("modalidad"):
                        defaults["modalidad"] = str(catedra_meta["modalidad"])
                    if catedra_meta.get("regimen"):
                        defaults["regimen"] = str(catedra_meta["regimen"])

                    curso, created = Curso.objects.update_or_create(
                        docente=request.user,
                        client_id=curso_client_id,
                        defaults=defaults,
                    )
                    if created:
                        creados_cursos += 1

                # Bloque horario opcional ingresado en la vista previa
                horario = str(catedra_meta.get("horario") or "").strip()
                dia = catedra_meta.get("dia")
                if horario and dia:
                    aula_blq = str(catedra_meta.get("aula") or remote["aulaClassroom"] or "").strip()
                    Bloque.objects.update_or_create(
                        docente=request.user,
                        client_id=f"blq-cr-{curso.client_id}-{dia}-{horario}",
                        defaults={
                            "curso_id": curso.client_id,
                            "dia": int(dia),
                            "horario": horario,
                            "aula": aula_blq,
                        },
                    )

                ce, ci, ct, ca = _import_students_and_tasks(request.user, curso, c)
                creados_est += ce
                creadas_ins += ci
                creadas_tareas += ct
                creadas_actividades += ca

        return Response(
            {
                "cursosCreados": creados_cursos,
                "cursosVinculados": vinculados_cursos,
                "estudiantesCreados": creados_est,
                "inscripcionesCreadas": creadas_ins,
                "tareasCreadas": creadas_tareas,
                "actividadesCreadas": creadas_actividades,
                "ultimaSincronizacion": now_iso,
            }
        )


class ClassroomSyncView(APIView):
    """Sincroniza SOLO cursos ya vinculados, detecta diferencias y avisa cursos nuevos."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:
            remote_courses = fetch_classroom_courses_and_students(request.user)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except HttpError as exc:
            msg, code = _format_google_http_error(exc)
            return Response({"detail": msg, "needsReauth": code == 403}, status=code)

        linked_courses = {
            c.classroom_id: c
            for c in Curso.objects.filter(docente=request.user, classroom_id__isnull=False)
            if c.classroom_id
        }

        now_iso = timezone.now().isoformat()
        cursos_actualizados = 0
        est_nuevos = 0
        tareas_nuevas = 0
        cursos_nuevos: list[dict] = []
        diferencias: list[dict] = []

        with transaction.atomic():
            for c in remote_courses:
                cid = c["classroomId"]
                curso = linked_courses.get(cid)
                if not curso:
                    cursos_nuevos.append(
                        {
                            "classroomId": cid,
                            "asignatura": c.get("asignatura", ""),
                            "grupo": c.get("grupo", ""),
                            "courseState": c.get("courseState", "ACTIVE"),
                        }
                    )
                    continue

                remote = _extract_remote_course_fields(c)
                snapshot = curso.classroom_snapshot if isinstance(curso.classroom_snapshot, dict) else {}
                new_snapshot = dict(snapshot)
                changed = False

                for model_attr, json_key, label in SYNC_FIELD_MAP:
                    local_val = str(getattr(curso, model_attr, "") or "")
                    remote_val = remote[json_key]
                    snap_val = snapshot.get(json_key)

                    if snap_val is None:
                        # Sin línea base previa: solo rellenar si local está vacío
                        if not local_val and remote_val:
                            setattr(curso, model_attr, remote_val)
                            new_snapshot[json_key] = remote_val
                            changed = True
                        elif local_val != remote_val and remote_val:
                            diferencias.append(
                                {
                                    "cursoId": curso.client_id,
                                    "cursoNombre": curso.asignatura,
                                    "field": json_key,
                                    "label": label,
                                    "localValue": local_val,
                                    "remoteValue": remote_val,
                                }
                            )
                        else:
                            new_snapshot[json_key] = remote_val
                        continue

                    snap_str = str(snap_val)
                    if remote_val == snap_str:
                        # Google no cambió este campo
                        continue

                    if local_val == snap_str:
                        # Usuario no editó localmente: seguro actualizar
                        setattr(curso, model_attr, remote_val)
                        new_snapshot[json_key] = remote_val
                        changed = True
                    elif local_val != remote_val:
                        # Conflicto: usuario editó localmente Y Google cambió
                        diferencias.append(
                            {
                                "cursoId": curso.client_id,
                                "cursoNombre": curso.asignatura,
                                "field": json_key,
                                "label": label,
                                "localValue": local_val,
                                "remoteValue": remote_val,
                            }
                        )

                curso.classroom_updated_at = str(c.get("updateTime") or curso.classroom_updated_at)
                curso.classroom_last_sync_at = now_iso
                curso.classroom_snapshot = new_snapshot
                curso.save()
                if changed:
                    cursos_actualizados += 1

                ce, _, ct, _ = _import_students_and_tasks(request.user, curso, c)
                est_nuevos += ce
                tareas_nuevas += ct

        return Response(
            {
                "ultimaSincronizacion": now_iso,
                "cursosVinculados": len(linked_courses),
                "cursosActualizados": cursos_actualizados,
                "estudiantesNuevos": est_nuevos,
                "tareasNuevas": tareas_nuevas,
                "cursosNuevos": cursos_nuevos,
                "diferencias": diferencias,
            }
        )


class ClassroomApplyDiffView(APIView):
    """Aplica únicamente las diferencias confirmadas explícitamente por el docente."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        changes = request.data.get("changes") or []
        if not isinstance(changes, list):
            return Response({"detail": "Formato inválido."}, status=status.HTTP_400_BAD_REQUEST)

        key_to_attr = {json_key: model_attr for model_attr, json_key, _ in SYNC_FIELD_MAP}
        applied = 0

        with transaction.atomic():
            for ch in changes:
                curso_id = str(ch.get("cursoId") or "")
                field = str(ch.get("field") or "")
                value = str(ch.get("value") or "")
                attr = key_to_attr.get(field)
                if not attr or not curso_id:
                    continue
                curso = Curso.objects.filter(docente=request.user, client_id=curso_id).first()
                if not curso:
                    continue
                setattr(curso, attr, value)
                snap = dict(curso.classroom_snapshot or {})
                snap[field] = value
                curso.classroom_snapshot = snap
                curso.save()
                applied += 1

        return Response({"applied": applied})


class ClassroomPushGradesView(APIView):
    """Envía calificaciones a Classroom solo para actividades creadas por la app y con confirmación."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        actividad_id = request.data.get("actividadId", "")
        confirmed = bool(request.data.get("confirmed", False))

        if not confirmed:
            return Response(
                {
                    "detail": "Debes confirmar explícitamente antes de enviar calificaciones a Classroom."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        act = ActividadEvaluada.objects.filter(
            docente=request.user, client_id=actividad_id
        ).first()
        if not act:
            return Response({"detail": "Actividad no encontrada."}, status=status.HTTP_404_NOT_FOUND)

        if not act.creada_por_app:
            return Response(
                {
                    "detail": "Solo se pueden enviar notas de actividades creadas por Cátedra."
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        if not act.classroom_course_work_id:
            return Response(
                {"detail": "La actividad no está vinculada a una tarea de Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        curso = Curso.objects.filter(docente=request.user, client_id=act.curso_id).first()
        if not curso or not curso.classroom_id:
            return Response(
                {"detail": "El curso no está vinculado a Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        cals = Calificacion.objects.filter(
            docente=request.user, actividad_id=act.client_id, estado="calificada"
        )
        enviadas = 0
        for cal in cals:
            if cal.puntaje is None:
                continue
            est = Estudiante.objects.filter(
                docente=request.user, client_id=cal.estudiante_id
            ).first()
            if not est or not est.classroom_user_id:
                continue
            push_grade_to_classroom(
                request.user,
                curso.classroom_id,
                act.classroom_course_work_id,
                est.classroom_user_id,
                cal.puntaje,
            )
            enviadas += 1

        return Response({"enviadas": enviadas, "actividadId": act.client_id})


class ClassroomWorkView(APIView):
    """Lista 'Trabajo en clase' (temas, tareas y materiales) en solo lectura."""

    permission_classes = [IsAuthenticated]

    def get(self, request, curso_id: str):
        curso = Curso.objects.filter(docente=request.user, client_id=curso_id).first()
        if not curso:
            return Response({"detail": "Curso no encontrado."}, status=status.HTTP_404_NOT_FOUND)
        if not curso.classroom_id:
            return Response(
                {
                    "linked": False,
                    "temas": [],
                    "totalItems": 0,
                    "advertencias": ["Este curso no está vinculado a Google Classroom."],
                    "missingScopes": [],
                }
            )
        try:
            data = fetch_classroom_work(request.user, curso.classroom_id)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except HttpError as exc:
            msg, code = _format_google_http_error(exc)
            return Response({"detail": msg, "needsReauth": code == 403}, status=code)

        return Response(
            {
                "linked": True,
                "classroomId": curso.classroom_id,
                "alternateLink": curso.classroom_link,
                **data,
            }
        )


class ClassroomWorkCreateView(APIView):
    """Crea una tarea o material en Google Classroom (por defecto en borrador)."""

    permission_classes = [IsAuthenticated]

    def post(self, request, curso_id: str):
        curso = Curso.objects.filter(docente=request.user, client_id=curso_id).first()
        if not curso or not curso.classroom_id:
            return Response(
                {"detail": "Curso no vinculado a Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        title = str(request.data.get("title") or "").strip()
        if not title:
            return Response({"detail": "El título es obligatorio."}, status=status.HTTP_400_BAD_REQUEST)

        state = request.data.get("state", "DRAFT")
        if state == "PUBLISHED" and not bool(request.data.get("confirmed", False)):
            return Response(
                {"detail": "Debes confirmar explícitamente antes de publicar en Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            created = create_classroom_work_item(request.user, curso.classroom_id, request.data)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except HttpError as exc:
            msg, code = _format_google_http_error(exc)
            return Response({"detail": msg, "needsReauth": code == 403}, status=code)

        return Response(
            {
                "id": created.get("id"),
                "title": created.get("title"),
                "state": created.get("state"),
                "alternateLink": created.get("alternateLink", ""),
            },
            status=status.HTTP_201_CREATED,
        )


class ClassroomWorkItemDetailView(APIView):
    """Edita, publica o elimina una tarea o material creado por Cátedra en Classroom."""

    permission_classes = [IsAuthenticated]

    def patch(self, request, curso_id: str, item_type: str, item_id: str):
        curso = Curso.objects.filter(docente=request.user, client_id=curso_id).first()
        if not curso or not curso.classroom_id:
            return Response(
                {"detail": "Curso no vinculado a Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if item_type not in ("courseWork", "material"):
            return Response({"detail": "Tipo inválido."}, status=status.HTTP_400_BAD_REQUEST)

        if request.data.get("state") == "PUBLISHED" and not bool(request.data.get("confirmed", False)):
            return Response(
                {"detail": "Debes confirmar antes de publicar en Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            updated = update_classroom_work_item(
                request.user, curso.classroom_id, item_type, item_id, request.data
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except HttpError as exc:
            if getattr(exc.resp, "status", 0) == 403:
                return Response(
                    {
                        "detail": (
                            "Google no permite editar este elemento desde Cátedra "
                            "(probablemente fue creado fuera de la app o falta permiso). "
                            "Usa 'Abrir en Classroom'."
                        ),
                        "readOnlyExternal": True,
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
            msg, code = _format_google_http_error(exc)
            return Response({"detail": msg}, status=code)

        return Response(
            {
                "id": updated.get("id"),
                "title": updated.get("title"),
                "state": updated.get("state"),
                "alternateLink": updated.get("alternateLink", ""),
            }
        )

    def delete(self, request, curso_id: str, item_type: str, item_id: str):
        if request.query_params.get("confirmed") != "true":
            return Response(
                {"detail": "Debes confirmar explícitamente antes de eliminar en Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        curso = Curso.objects.filter(docente=request.user, client_id=curso_id).first()
        if not curso or not curso.classroom_id:
            return Response(
                {"detail": "Curso no vinculado a Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if item_type not in ("courseWork", "material"):
            return Response({"detail": "Tipo inválido."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            delete_classroom_work_item(request.user, curso.classroom_id, item_type, item_id)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except HttpError as exc:
            if getattr(exc.resp, "status", 0) == 403:
                return Response(
                    {
                        "detail": (
                            "Google no permite eliminar este elemento desde Cátedra "
                            "(solo se pueden eliminar elementos creados por la app). "
                            "Usa 'Abrir en Classroom'."
                        ),
                        "readOnlyExternal": True,
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
            msg, code = _format_google_http_error(exc)
            return Response({"detail": msg}, status=code)

        return Response(status=status.HTTP_204_NO_CONTENT)


class ClassroomCourseUpdateView(APIView):
    """Edita la información del curso en Cátedra y opcionalmente en Google Classroom."""

    permission_classes = [IsAuthenticated]

    def patch(self, request, curso_id: str):
        curso = Curso.objects.filter(docente=request.user, client_id=curso_id).first()
        if not curso:
            return Response({"detail": "Curso no encontrado."}, status=status.HTTP_404_NOT_FOUND)

        data = request.data or {}
        sync_to_classroom = bool(data.get("syncToClassroom", False))
        confirmed = bool(data.get("confirmed", False))

        if sync_to_classroom and not curso.classroom_id:
            return Response(
                {"detail": "Este curso no está vinculado a Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if sync_to_classroom and not confirmed:
            return Response(
                {
                    "detail": "Debes confirmar explícitamente antes de modificar el curso en Google Classroom."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        new_asignatura = str(data.get("asignatura", curso.asignatura) or "").strip()
        if not new_asignatura:
            return Response(
                {"detail": "El nombre del curso es obligatorio."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        new_grupo = str(data.get("grupo", curso.grupo) or "").strip()
        new_aula = str(data.get("aulaClassroom", curso.aula_classroom) or "").strip()
        new_heading = str(data.get("encabezadoClassroom", curso.encabezado_classroom) or "").strip()
        new_desc = str(data.get("descripcionClassroom", curso.descripcion_classroom) or "").strip()

        remote_updated = None
        if sync_to_classroom:
            try:
                remote_updated = update_classroom_course(
                    request.user,
                    curso.classroom_id,
                    {
                        "name": new_asignatura,
                        "section": new_grupo,
                        "room": new_aula,
                        "descriptionHeading": new_heading,
                        "description": new_desc,
                    },
                )
            except ValueError as exc:
                return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
            except HttpError as exc:
                if getattr(exc.resp, "status", 0) == 403:
                    return Response(
                        {
                            "detail": (
                                "Google no permitió editar este curso desde Cátedra "
                                "(verifica permisos o restricciones del administrador). "
                                "Usa 'Abrir en Classroom'."
                            ),
                            "readOnlyExternal": True,
                            "needsReauth": True,
                        },
                        status=status.HTTP_403_FORBIDDEN,
                    )
                msg, code = _format_google_http_error(exc)
                return Response({"detail": msg}, status=code)

        # Guardar campos compartidos + propios de Cátedra
        curso.asignatura = new_asignatura
        curso.grupo = new_grupo
        curso.aula_classroom = new_aula
        curso.encabezado_classroom = new_heading
        curso.descripcion_classroom = new_desc
        if "descripcion" in data:
            curso.descripcion = str(data.get("descripcion") or "").strip()
        elif new_heading or new_desc:
            curso.descripcion = new_heading or new_desc

        if "carrera" in data and str(data.get("carrera") or "").strip():
            curso.carrera = str(data["carrera"]).strip()
        if "anioCarrera" in data and data["anioCarrera"]:
            curso.anio_carrera = int(data["anioCarrera"])
        if "anioAcademico" in data and data["anioAcademico"]:
            curso.anio_academico = int(data["anioAcademico"])
        if "modalidad" in data and str(data.get("modalidad") or "").strip():
            curso.modalidad = str(data["modalidad"]).strip()
        if "regimen" in data and str(data.get("regimen") or "").strip():
            curso.regimen = str(data["regimen"]).strip()

        if remote_updated is not None:
            now_iso = timezone.now().isoformat()
            snap = dict(curso.classroom_snapshot or {})
            snap.update(
                {
                    "asignatura": new_asignatura,
                    "grupo": new_grupo,
                    "aulaClassroom": new_aula,
                    "encabezadoClassroom": new_heading,
                    "descripcionClassroom": new_desc,
                }
            )
            curso.classroom_snapshot = snap
            curso.classroom_updated_at = str(
                remote_updated.get("updateTime") or curso.classroom_updated_at
            )
            curso.classroom_last_sync_at = now_iso

        curso.save()

        return Response(
            {
                "id": curso.client_id,
                "syncedToClassroom": remote_updated is not None,
                "asignatura": curso.asignatura,
                "grupo": curso.grupo,
                "aulaClassroom": curso.aula_classroom,
                "encabezadoClassroom": curso.encabezado_classroom,
                "descripcionClassroom": curso.descripcion_classroom,
                "classroomLink": curso.classroom_link,
                "classroomUpdatedAt": curso.classroom_updated_at,
                "classroomLastSyncAt": curso.classroom_last_sync_at,
            }
        )


class ClassroomPeopleView(APIView):
    """Lista docentes, estudiantes e invitaciones pendientes de un curso vinculado."""

    permission_classes = [IsAuthenticated]

    def get(self, request, curso_id: str):
        curso = Curso.objects.filter(docente=request.user, client_id=curso_id).first()
        if not curso:
            return Response({"detail": "Curso no encontrado."}, status=status.HTTP_404_NOT_FOUND)
        if not curso.classroom_id:
            return Response(
                {
                    "linked": False,
                    "teachers": [],
                    "students": [],
                    "invitations": [],
                    "advertencias": ["Este curso no está vinculado a Google Classroom."],
                }
            )
        try:
            data = fetch_classroom_people(request.user, curso.classroom_id)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except HttpError as exc:
            msg, code = _format_google_http_error(exc)
            return Response({"detail": msg, "needsReauth": code == 403}, status=code)

        return Response(
            {
                "linked": True,
                "classroomId": curso.classroom_id,
                "alternateLink": curso.classroom_link,
                **data,
            }
        )


class ClassroomPeopleInviteView(APIView):
    """Invita a un estudiante o docente por correo en Google Classroom."""

    permission_classes = [IsAuthenticated]

    def post(self, request, curso_id: str):
        curso = Curso.objects.filter(docente=request.user, client_id=curso_id).first()
        if not curso or not curso.classroom_id:
            return Response(
                {"detail": "Curso no vinculado a Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not bool(request.data.get("confirmed", False)):
            return Response(
                {"detail": "Debes confirmar explícitamente antes de enviar la invitación."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        email = str(request.data.get("email") or "").strip().lower()
        if not email or "@" not in email:
            return Response(
                {"detail": "Ingresa un correo electrónico válido."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        role = str(request.data.get("role") or "STUDENT").upper()
        if role not in ("STUDENT", "TEACHER"):
            role = "STUDENT"

        try:
            inv = invite_classroom_person(request.user, curso.classroom_id, email, role)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except HttpError as exc:
            code_http = getattr(exc.resp, "status", 0)
            if code_http == 409:
                return Response(
                    {"detail": f"{email} ya tiene una invitación pendiente o ya está inscrito."},
                    status=status.HTTP_409_CONFLICT,
                )
            if code_http == 403:
                return Response(
                    {
                        "detail": (
                            "Google no permitió enviar la invitación "
                            "(revisa permisos o restricciones del administrador)."
                        ),
                        "needsReauth": True,
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
            msg, code = _format_google_http_error(exc)
            return Response({"detail": msg}, status=code)

        return Response(
            {
                "id": inv.get("id", ""),
                "userId": inv.get("userId", email),
                "role": inv.get("role", role),
                "estado": "PENDIENTE",
            },
            status=status.HTTP_201_CREATED,
        )


class ClassroomPeopleRemoveView(APIView):
    """Retira un estudiante inscrito o cancela una invitación pendiente."""

    permission_classes = [IsAuthenticated]

    def delete(self, request, curso_id: str, kind: str, target_id: str):
        if request.query_params.get("confirmed") != "true":
            return Response(
                {"detail": "Debes confirmar explícitamente antes de retirar en Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        curso = Curso.objects.filter(docente=request.user, client_id=curso_id).first()
        if not curso or not curso.classroom_id:
            return Response(
                {"detail": "Curso no vinculado a Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if kind not in ("student", "invitation"):
            return Response({"detail": "Tipo inválido."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            if kind == "student":
                remove_classroom_student(request.user, curso.classroom_id, target_id)
            else:
                delete_classroom_invitation(request.user, target_id)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except HttpError as exc:
            msg, code = _format_google_http_error(exc)
            return Response({"detail": msg, "needsReauth": code == 403}, status=code)

        return Response(status=status.HTTP_204_NO_CONTENT)


class ClassroomSubmissionsView(APIView):
    """Lista las entregas (studentSubmissions) de una tarea en Classroom."""

    permission_classes = [IsAuthenticated]

    def get(self, request, curso_id: str, course_work_id: str):
        curso = Curso.objects.filter(docente=request.user, client_id=curso_id).first()
        if not curso:
            return Response({"detail": "Curso no encontrado."}, status=status.HTTP_404_NOT_FOUND)
        if not curso.classroom_id:
            return Response(
                {"detail": "Curso no vinculado a Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            subs = fetch_classroom_submissions(request.user, curso.classroom_id, course_work_id)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except HttpError as exc:
            msg, code = _format_google_http_error(exc)
            return Response({"detail": msg, "needsReauth": code == 403}, status=code)

        return Response({"courseWorkId": course_work_id, "submissions": subs})


class ClassroomSubmissionGradeView(APIView):
    """Guarda borrador/nota asignada para una entrega creada por Cátedra."""

    permission_classes = [IsAuthenticated]

    def patch(self, request, curso_id: str, course_work_id: str, submission_id: str):
        if not bool(request.data.get("confirmed", False)):
            return Response(
                {"detail": "Debes confirmar explícitamente antes de enviar la nota a Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        curso = Curso.objects.filter(docente=request.user, client_id=curso_id).first()
        if not curso or not curso.classroom_id:
            return Response(
                {"detail": "Curso no vinculado a Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        raw_draft = request.data.get("draftGrade")
        raw_assigned = request.data.get("assignedGrade")
        if raw_draft is None or str(raw_draft) == "":
            return Response(
                {"detail": "Ingresa una nota numérica válida."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        draft_grade = float(raw_draft)
        assigned_grade = float(raw_assigned) if raw_assigned not in (None, "") else None

        try:
            updated = grade_classroom_submission(
                request.user,
                curso.classroom_id,
                course_work_id,
                submission_id,
                draft_grade,
                assigned_grade,
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except HttpError as exc:
            if getattr(exc.resp, "status", 0) == 403:
                return Response(
                    {
                        "detail": (
                            "Google Classroom no permite calificar entregas de tareas creadas "
                            "fuera de Cátedra. Usa 'Abrir en Classroom'."
                        ),
                        "readOnlyExternal": True,
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
            msg, code = _format_google_http_error(exc)
            return Response({"detail": msg}, status=code)

        return Response(
            {
                "id": updated.get("id", submission_id),
                "draftGrade": updated.get("draftGrade"),
                "assignedGrade": updated.get("assignedGrade"),
                "state": updated.get("state"),
            }
        )


class ClassroomSubmissionReturnView(APIView):
    """Devuelve una entrega al estudiante en Google Classroom."""

    permission_classes = [IsAuthenticated]

    def post(self, request, curso_id: str, course_work_id: str, submission_id: str):
        if not bool(request.data.get("confirmed", False)):
            return Response(
                {"detail": "Debes confirmar antes de devolver la entrega en Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        curso = Curso.objects.filter(docente=request.user, client_id=curso_id).first()
        if not curso or not curso.classroom_id:
            return Response(
                {"detail": "Curso no vinculado a Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            return_classroom_submission(
                request.user, curso.classroom_id, course_work_id, submission_id
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except HttpError as exc:
            if getattr(exc.resp, "status", 0) == 403:
                return Response(
                    {
                        "detail": (
                            "Google Classroom no permite devolver entregas de tareas creadas "
                            "fuera de Cátedra. Usa 'Abrir en Classroom'."
                        ),
                        "readOnlyExternal": True,
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
            msg, code = _format_google_http_error(exc)
            return Response({"detail": msg}, status=code)

        return Response({"returned": True, "id": submission_id})


class ClassroomAnnouncementsView(APIView):
    """Lista los anuncios (Novedades) de un curso vinculado en Google Classroom."""

    permission_classes = [IsAuthenticated]

    def get(self, request, curso_id: str):
        curso = Curso.objects.filter(docente=request.user, client_id=curso_id).first()
        if not curso:
            return Response({"detail": "Curso no encontrado."}, status=status.HTTP_404_NOT_FOUND)
        if not curso.classroom_id:
            return Response(
                {
                    "linked": False,
                    "announcements": [],
                    "missingScopes": [],
                }
            )
        try:
            items = fetch_classroom_announcements(request.user, curso.classroom_id)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except HttpError as exc:
            msg, code = _format_google_http_error(exc)
            missing = (
                ["https://www.googleapis.com/auth/classroom.announcements"]
                if code == 403
                else []
            )
            return Response(
                {"detail": msg, "needsReauth": code == 403, "missingScopes": missing},
                status=code,
            )

        return Response(
            {
                "linked": True,
                "classroomId": curso.classroom_id,
                "alternateLink": curso.classroom_link,
                "announcements": items,
                "missingScopes": [],
            }
        )


class ClassroomAnnouncementCreateView(APIView):
    """Crea un anuncio en Google Classroom (por defecto como borrador)."""

    permission_classes = [IsAuthenticated]

    def post(self, request, curso_id: str):
        curso = Curso.objects.filter(docente=request.user, client_id=curso_id).first()
        if not curso or not curso.classroom_id:
            return Response(
                {"detail": "Curso no vinculado a Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        text = str(request.data.get("text") or "").strip()
        if not text:
            return Response(
                {"detail": "El texto del anuncio es obligatorio."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        state = request.data.get("state", "DRAFT")
        if state == "PUBLISHED" and not bool(request.data.get("confirmed", False)):
            return Response(
                {"detail": "Debes confirmar explícitamente antes de publicar en Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            created = create_classroom_announcement(request.user, curso.classroom_id, request.data)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except HttpError as exc:
            msg, code = _format_google_http_error(exc)
            return Response({"detail": msg, "needsReauth": code == 403}, status=code)

        return Response(
            {
                "id": created.get("id", ""),
                "text": created.get("text", text),
                "state": created.get("state", state),
                "alternateLink": created.get("alternateLink", ""),
            },
            status=status.HTTP_201_CREATED,
        )


class ClassroomAnnouncementDetailView(APIView):
    """Edita, publica o elimina un anuncio creado por Cátedra en Google Classroom."""

    permission_classes = [IsAuthenticated]

    def patch(self, request, curso_id: str, ann_id: str):
        curso = Curso.objects.filter(docente=request.user, client_id=curso_id).first()
        if not curso or not curso.classroom_id:
            return Response(
                {"detail": "Curso no vinculado a Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if request.data.get("state") == "PUBLISHED" and not bool(request.data.get("confirmed", False)):
            return Response(
                {"detail": "Debes confirmar explícitamente antes de publicar en Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            updated = update_classroom_announcement(
                request.user, curso.classroom_id, ann_id, request.data
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except HttpError as exc:
            if getattr(exc.resp, "status", 0) == 403:
                return Response(
                    {
                        "detail": (
                            "Google Classroom no permite editar anuncios creados fuera de Cátedra. "
                            "Usa 'Abrir en Classroom'."
                        ),
                        "readOnlyExternal": True,
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
            msg, code = _format_google_http_error(exc)
            return Response({"detail": msg}, status=code)

        return Response(
            {
                "id": updated.get("id", ann_id),
                "text": updated.get("text", ""),
                "state": updated.get("state", ""),
                "alternateLink": updated.get("alternateLink", ""),
            }
        )

    def delete(self, request, curso_id: str, ann_id: str):
        if request.query_params.get("confirmed") != "true":
            return Response(
                {"detail": "Debes confirmar explícitamente antes de eliminar en Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        curso = Curso.objects.filter(docente=request.user, client_id=curso_id).first()
        if not curso or not curso.classroom_id:
            return Response(
                {"detail": "Curso no vinculado a Google Classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            delete_classroom_announcement(request.user, curso.classroom_id, ann_id)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except HttpError as exc:
            if getattr(exc.resp, "status", 0) == 403:
                return Response(
                    {
                        "detail": (
                            "Google Classroom no permite eliminar anuncios creados fuera de Cátedra. "
                            "Usa 'Abrir en Classroom'."
                        ),
                        "readOnlyExternal": True,
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
            msg, code = _format_google_http_error(exc)
            return Response({"detail": msg}, status=code)

        return Response(status=status.HTTP_204_NO_CONTENT)


class DriveAttachFileView(APIView):
    """Valida y devuelve metadatos de un recurso en Google Drive (`drive.file`)."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        file_id = str(request.data.get("fileId", "")).strip()
        if not file_id:
            return Response(
                {"detail": "Se requiere fileId de Google Drive."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            meta = get_drive_file_metadata(request.user, file_id)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(
            {
                "id": meta.get("id"),
                "nombre": meta.get("name"),
                "mimeType": meta.get("mimeType"),
                "url": meta.get("webViewLink"),
                "iconUrl": meta.get("iconLink"),
                "scope": DRIVE_FILE_SCOPE,
            }
        )
