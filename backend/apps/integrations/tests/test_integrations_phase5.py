from unittest.mock import patch

import pytest
from django.test import Client

from apps.academic.models import ActividadEvaluada, Calificacion, Curso, Estudiante, Tarea
from apps.accounts.models import Docente


def _auth_client() -> tuple[Docente, Client]:
    doc = Docente.objects.create_user(
        username="doccr",
        email="doccr@ejemplo.edu",
        password="test-password-123",
    )
    client = Client()
    client.force_login(doc)
    return doc, client


@pytest.mark.django_db
def test_classroom_preview_and_idempotent_import():
    _, client = _auth_client()
    fake_remote = [
        {
            "classroomId": "cr-100",
            "asignatura": "Cálculo I",
            "grupo": "G1",
            "descripcion": "Curso remoto",
            "estudiantes": [
                {
                    "classroomUserId": "u-1",
                    "nombres": "Ana",
                    "apellidos": "López",
                    "correo": "ana@ejemplo.edu",
                }
            ],
            "tareas": [
                {
                    "classroomCourseWorkId": "cw-1",
                    "titulo": "Tarea de prueba 1",
                    "estado": "DRAFT",
                    "puntajeMaximo": 100,
                    "fechaEntrega": "2027-01-15",
                }
            ],
        }
    ]
    with patch(
        "apps.integrations.views.fetch_classroom_courses_and_students",
        return_value=fake_remote,
    ):
        prev = client.get("/api/integrations/classroom/preview/")
        assert prev.status_code == 200
        assert prev.json()["courses"][0]["yaImportado"] is False
        assert prev.json()["courses"][0]["tareas"][0]["yaImportado"] is False

        imp1 = client.post(
            "/api/integrations/classroom/import/",
            data={"courses": fake_remote},
            content_type="application/json",
        )
        imp2 = client.post(
            "/api/integrations/classroom/import/",
            data={"courses": fake_remote},
            content_type="application/json",
        )
        assert imp1.status_code == 200
        assert imp1.json()["cursosCreados"] == 1
        assert imp1.json()["tareasCreadas"] == 1
        assert imp1.json()["actividadesCreadas"] == 1
        assert imp2.json()["cursosCreados"] == 0
        assert imp2.json()["estudiantesCreados"] == 0
        assert imp2.json()["inscripcionesCreadas"] == 0
        assert imp2.json()["tareasCreadas"] == 0
        assert imp2.json()["actividadesCreadas"] == 0

        assert Tarea.objects.filter(client_id="tar-cr-cw-1").exists()
        act = ActividadEvaluada.objects.get(client_id="act-cr-cw-1")
        assert act.creada_por_app is False

        prev2 = client.get("/api/integrations/classroom/preview/")
        assert prev2.json()["courses"][0]["yaImportado"] is True
        assert prev2.json()["courses"][0]["tareas"][0]["yaImportado"] is True


@pytest.mark.django_db
def test_push_grades_requires_confirmation_and_created_by_app():
    doc, client = _auth_client()
    curso = Curso.objects.create(
        docente=doc,
        client_id="cur-1",
        asignatura="Cálculo I",
        grupo="G1",
        classroom_id="cr-1",
    )
    est = Estudiante.objects.create(
        docente=doc,
        client_id="est-1",
        nombres="Mateo",
        apellidos="Reyes",
        classroom_user_id="u-1",
    )
    act_externa = ActividadEvaluada.objects.create(
        docente=doc,
        client_id="act-ext",
        curso_id=curso.client_id,
        corte_id="c1",
        titulo="Externa",
        puntaje_maximo=100,
        ponderacion=10,
        classroom_course_work_id="cw-ext",
        creada_por_app=False,
    )
    act_app = ActividadEvaluada.objects.create(
        docente=doc,
        client_id="act-app",
        curso_id=curso.client_id,
        corte_id="c1",
        titulo="Creada en Cátedra",
        puntaje_maximo=100,
        ponderacion=10,
        classroom_course_work_id="cw-app",
        creada_por_app=True,
    )
    Calificacion.objects.create(
        docente=doc,
        client_id="cal-1",
        actividad_id=act_app.client_id,
        estudiante_id=est.client_id,
        curso_id=curso.client_id,
        puntaje=92,
        estado="calificada",
    )

    # Sin confirmación -> 400
    r_no_conf = client.post(
        "/api/integrations/classroom/push-grades/",
        data={"actividadId": act_app.client_id, "confirmed": False},
        content_type="application/json",
    )
    assert r_no_conf.status_code == 400

    # No creada por la app -> 403
    r_ext = client.post(
        "/api/integrations/classroom/push-grades/",
        data={"actividadId": act_externa.client_id, "confirmed": True},
        content_type="application/json",
    )
    assert r_ext.status_code == 403

    # Creada por la app + confirmada -> OK
    with patch("apps.integrations.views.push_grade_to_classroom") as mock_push:
        r_ok = client.post(
            "/api/integrations/classroom/push-grades/",
            data={"actividadId": act_app.client_id, "confirmed": True},
            content_type="application/json",
        )
        assert r_ok.status_code == 200
        assert r_ok.json()["enviadas"] == 1
        mock_push.assert_called_once_with(doc, "cr-1", "cw-app", "u-1", 92.0)


@pytest.mark.django_db
def test_sync_detects_new_courses_and_protects_local_edits():
    doc, client = _auth_client()
    curso = Curso.objects.create(
        docente=doc,
        client_id="cur-local-1",
        asignatura="Matemática Editada",
        grupo="IM-1A",
        carrera="Ing. Mecánica",
        aula_classroom="A-1",
        encabezado_classroom="Old Heading",
        classroom_state="ACTIVE",
        classroom_id="cr-linked",
        classroom_snapshot={
            "asignatura": "Matemática Original",
            "grupo": "IM-1A",
            "aulaClassroom": "A-1",
            "encabezadoClassroom": "Old Heading",
            "descripcionClassroom": "",
            "classroomState": "ACTIVE",
            "classroomLink": "",
        },
    )

    fake_remote = [
        {
            "classroomId": "cr-linked",
            "asignatura": "Matemática Renombrada en Google",
            "grupo": "IM-1A",
            "room": "B-202",  # no editada localmente -> auto-actualiza
            "descriptionHeading": "Old Heading",
            "description": "",
            "courseState": "ACTIVE",
            "alternateLink": "",
            "updateTime": "2026-12-30T10:00:00Z",
            "estudiantes": [],
            "tareas": [],
        },
        {
            "classroomId": "cr-new",
            "asignatura": "Curso Nuevo Sin Importar",
            "grupo": "G2",
            "courseState": "ACTIVE",
            "estudiantes": [],
            "tareas": [],
        },
    ]

    with patch(
        "apps.integrations.views.fetch_classroom_courses_and_students",
        return_value=fake_remote,
    ):
        resp = client.post("/api/integrations/classroom/sync/")
        assert resp.status_code == 200
        body = resp.json()

        # No importa cursos nuevos automáticamente
        assert len(body["cursosNuevos"]) == 1
        assert body["cursosNuevos"][0]["classroomId"] == "cr-new"
        assert not Curso.objects.filter(docente=doc, classroom_id="cr-new").exists()

        # Detecta conflicto en `asignatura` y NO la sobrescribe
        assert any(d["field"] == "asignatura" for d in body["diferencias"])
        curso.refresh_from_db()
        assert curso.asignatura == "Matemática Editada"
        assert curso.carrera == "Ing. Mecánica"  # campo propio intacto
        assert curso.aula_classroom == "B-202"  # campo no editado sí se actualizó

    # Aplicar diferencia confirmada
    apply_resp = client.post(
        "/api/integrations/classroom/apply-diff/",
        data={
            "changes": [
                {
                    "cursoId": curso.client_id,
                    "field": "asignatura",
                    "value": "Matemática Renombrada en Google",
                }
            ]
        },
        content_type="application/json",
    )
    assert apply_resp.status_code == 200
    assert apply_resp.json()["applied"] == 1
    curso.refresh_from_db()
    assert curso.asignatura == "Matemática Renombrada en Google"


@pytest.mark.django_db
def test_classroom_work_endpoint_returns_topics_and_attachments():
    doc, client = _auth_client()
    curso = Curso.objects.create(
        docente=doc,
        client_id="cur-work-1",
        asignatura="Física I",
        grupo="G1",
        classroom_id="cr-work-1",
    )
    fake_work = {
        "temas": [
            {
                "id": "t-1",
                "nombre": "Unidad 1",
                "items": [
                    {
                        "id": "cw-1",
                        "itemType": "courseWork",
                        "workType": "ASSIGNMENT",
                        "title": "Guía 1",
                        "description": "Resolver ejercicios",
                        "state": "PUBLISHED",
                        "topicId": "t-1",
                        "dueDate": "2027-02-01",
                        "dueTime": "23:59",
                        "maxPoints": 100,
                        "alternateLink": "https://classroom.google.com/c/1/a/1",
                        "materials": [
                            {"kind": "drive", "title": "PDF", "url": "https://drive.google.com/file/1"}
                        ],
                        "associatedWithDeveloper": False,
                        "updateTime": "",
                    }
                ],
            }
        ],
        "totalItems": 1,
        "advertencias": [],
        "missingScopes": [],
    }
    with patch("apps.integrations.views.fetch_classroom_work", return_value=fake_work):
        resp = client.get(f"/api/integrations/classroom/courses/{curso.client_id}/work/")
        assert resp.status_code == 200
        body = resp.json()
        assert body["linked"] is True
        assert body["temas"][0]["nombre"] == "Unidad 1"
        assert body["temas"][0]["items"][0]["materials"][0]["kind"] == "drive"


@pytest.mark.django_db
def test_classroom_work_create_publish_delete_require_confirmation():
    doc, client = _auth_client()
    curso = Curso.objects.create(
        docente=doc,
        client_id="cur-w2",
        asignatura="Álgebra",
        grupo="G1",
        classroom_id="cr-w2",
    )

    # Publicar sin confirmación -> 400
    r_unconf = client.post(
        f"/api/integrations/classroom/courses/{curso.client_id}/work/create/",
        data={"title": "Tarea", "state": "PUBLISHED", "confirmed": False},
        content_type="application/json",
    )
    assert r_unconf.status_code == 400

    # Crear borrador -> 201
    with patch(
        "apps.integrations.views.create_classroom_work_item",
        return_value={"id": "cw-new", "title": "Tarea Borrador", "state": "DRAFT", "alternateLink": "https://classroom.google.com/a"},
    ):
        r_ok = client.post(
            f"/api/integrations/classroom/courses/{curso.client_id}/work/create/",
            data={
                "itemType": "courseWork",
                "title": "Tarea Borrador",
                "state": "DRAFT",
                "maxPoints": 100,
                "materials": [{"kind": "link", "url": "https://example.com"}],
            },
            content_type="application/json",
        )
        assert r_ok.status_code == 201
        assert r_ok.json()["id"] == "cw-new"

    # Borrar sin confirmed=true -> 400
    r_del_no = client.delete(
        f"/api/integrations/classroom/courses/{curso.client_id}/work/courseWork/cw-new/"
    )
    assert r_del_no.status_code == 400

    with patch("apps.integrations.views.delete_classroom_work_item"):
        r_del_ok = client.delete(
            f"/api/integrations/classroom/courses/{curso.client_id}/work/courseWork/cw-new/?confirmed=true"
        )
        assert r_del_ok.status_code == 204


@pytest.mark.django_db
def test_classroom_course_update_local_and_remote():
    doc, client = _auth_client()
    curso = Curso.objects.create(
        docente=doc,
        client_id="cur-edit-1",
        asignatura="Física",
        grupo="G1",
        carrera="Ing. Mecánica",
        classroom_id="cr-edit-1",
    )

    # syncToClassroom=True sin confirmación -> 400
    r_no_conf = client.patch(
        f"/api/integrations/classroom/courses/{curso.client_id}/",
        data={"asignatura": "Física II", "syncToClassroom": True, "confirmed": False},
        content_type="application/json",
    )
    assert r_no_conf.status_code == 400

    # Edición local solamente
    r_local = client.patch(
        f"/api/integrations/classroom/courses/{curso.client_id}/",
        data={"asignatura": "Física II", "carrera": "Ing. Industrial", "syncToClassroom": False},
        content_type="application/json",
    )
    assert r_local.status_code == 200
    curso.refresh_from_db()
    assert curso.asignatura == "Física II"
    assert curso.carrera == "Ing. Industrial"

    # Edición sincronizada con Classroom -> actualiza snapshot
    with patch(
        "apps.integrations.views.update_classroom_course",
        return_value={"updateTime": "2026-12-30T12:00:00Z"},
    ) as mock_patch:
        r_sync = client.patch(
            f"/api/integrations/classroom/courses/{curso.client_id}/",
            data={
                "asignatura": "Física Aplicada",
                "grupo": "G2",
                "aulaClassroom": "B-301",
                "encabezadoClassroom": "Semestre 2027",
                "descripcionClassroom": "Curso actualizado",
                "syncToClassroom": True,
                "confirmed": True,
            },
            content_type="application/json",
        )
        assert r_sync.status_code == 200
        assert r_sync.json()["syncedToClassroom"] is True
        mock_patch.assert_called_once()
        curso.refresh_from_db()
        assert curso.aula_classroom == "B-301"
        assert curso.classroom_snapshot["asignatura"] == "Física Aplicada"


def test_utc_due_to_managua_date_shifts_day():
    from apps.integrations.services import _utc_due_to_managua_date

    # 2027-12-18 05:59 UTC == 2027-12-17 23:59 America/Managua
    local_date = _utc_due_to_managua_date(
        {"year": 2027, "month": 12, "day": 18},
        {"hours": 5, "minutes": 59},
    )
    assert local_date == "2027-12-17"


@pytest.mark.django_db
def test_classroom_people_invite_and_remove():
    doc, client = _auth_client()
    curso = Curso.objects.create(
        docente=doc,
        client_id="cur-ppl-1",
        asignatura="Cálculo I",
        grupo="G1",
        classroom_id="cr-ppl-1",
    )

    fake_people = {
        "teachers": [{"userId": "t-1", "nombreCompleto": "Prof. Demo", "correo": "prof@ejemplo.edu"}],
        "students": [{"userId": "s-1", "nombreCompleto": "Ana Demo", "correo": "ana@ejemplo.edu", "estado": "INSCRITO"}],
        "invitations": [{"id": "inv-1", "userId": "pend@ejemplo.edu", "role": "STUDENT", "estado": "PENDIENTE"}],
        "advertencias": [],
    }
    with patch("apps.integrations.views.fetch_classroom_people", return_value=fake_people):
        r = client.get(f"/api/integrations/classroom/courses/{curso.client_id}/people/")
        assert r.status_code == 200
        assert len(r.json()["students"]) == 1
        assert len(r.json()["invitations"]) == 1

    # Invitar sin confirmación -> 400
    r_no_conf = client.post(
        f"/api/integrations/classroom/courses/{curso.client_id}/people/invite/",
        data={"email": "nuevo@ejemplo.edu", "role": "STUDENT", "confirmed": False},
        content_type="application/json",
    )
    assert r_no_conf.status_code == 400

    with patch(
        "apps.integrations.views.invite_classroom_person",
        return_value={"id": "inv-2", "userId": "nuevo@ejemplo.edu", "role": "STUDENT"},
    ):
        r_inv = client.post(
            f"/api/integrations/classroom/courses/{curso.client_id}/people/invite/",
            data={"email": "nuevo@ejemplo.edu", "role": "STUDENT", "confirmed": True},
            content_type="application/json",
        )
        assert r_inv.status_code == 201
        assert r_inv.json()["estado"] == "PENDIENTE"

    # Retirar sin confirmed=true -> 400
    assert (
        client.delete(
            f"/api/integrations/classroom/courses/{curso.client_id}/people/student/s-1/"
        ).status_code
        == 400
    )

    with patch("apps.integrations.views.remove_classroom_student"):
        assert (
            client.delete(
                f"/api/integrations/classroom/courses/{curso.client_id}/people/student/s-1/?confirmed=true"
            ).status_code
            == 204
        )

    with patch("apps.integrations.views.delete_classroom_invitation"):
        assert (
            client.delete(
                f"/api/integrations/classroom/courses/{curso.client_id}/people/invitation/inv-1/?confirmed=true"
            ).status_code
            == 204
        )


@pytest.mark.django_db
def test_classroom_submissions_grade_and_return():
    doc, client = _auth_client()
    curso = Curso.objects.create(
        docente=doc,
        client_id="cur-sub-1",
        asignatura="Ecuaciones",
        grupo="G1",
        classroom_id="cr-sub-1",
    )

    fake_subs = [
        {
            "id": "sub-1",
            "userId": "u-1",
            "studentName": "Ana Demo",
            "studentEmail": "ana@ejemplo.edu",
            "state": "TURNED_IN",
            "draftGrade": None,
            "assignedGrade": None,
            "late": False,
            "updateTime": "",
            "alternateLink": "https://classroom.google.com/sub/1",
            "attachments": [],
            "associatedWithDeveloper": True,
        }
    ]
    with patch("apps.integrations.views.fetch_classroom_submissions", return_value=fake_subs):
        r = client.get(f"/api/integrations/classroom/courses/{curso.client_id}/submissions/cw-1/")
        assert r.status_code == 200
        assert r.json()["submissions"][0]["state"] == "TURNED_IN"

    # Calificar sin confirmación -> 400
    assert (
        client.patch(
            f"/api/integrations/classroom/courses/{curso.client_id}/submissions/cw-1/sub-1/",
            data={"draftGrade": 85, "confirmed": False},
            content_type="application/json",
        ).status_code
        == 400
    )

    with patch(
        "apps.integrations.views.grade_classroom_submission",
        return_value={"id": "sub-1", "draftGrade": 85, "assignedGrade": 85, "state": "TURNED_IN"},
    ):
        r_g = client.patch(
            f"/api/integrations/classroom/courses/{curso.client_id}/submissions/cw-1/sub-1/",
            data={"draftGrade": 85, "assignedGrade": 85, "confirmed": True},
            content_type="application/json",
        )
        assert r_g.status_code == 200
        assert r_g.json()["assignedGrade"] == 85

    # Devolver sin confirmación -> 400
    assert (
        client.post(
            f"/api/integrations/classroom/courses/{curso.client_id}/submissions/cw-1/sub-1/return/",
            data={"confirmed": False},
            content_type="application/json",
        ).status_code
        == 400
    )

    with patch("apps.integrations.views.return_classroom_submission"):
        r_ret = client.post(
            f"/api/integrations/classroom/courses/{curso.client_id}/submissions/cw-1/sub-1/return/",
            data={"confirmed": True},
            content_type="application/json",
        )
        assert r_ret.status_code == 200
        assert r_ret.json()["returned"] is True


@pytest.mark.django_db
def test_classroom_announcements_crud_and_confirmation():
    doc, client = _auth_client()
    curso = Curso.objects.create(
        docente=doc,
        client_id="cur-ann-1",
        asignatura="Álgebra",
        grupo="G1",
        classroom_id="cr-ann-1",
    )

    fake_anns = [
        {
            "id": "ann-1",
            "text": "Bienvenidos al curso",
            "state": "PUBLISHED",
            "alternateLink": "https://classroom.google.com/ann/1",
            "creationTime": "2027-01-10T15:00:00Z",
            "updateTime": "2027-01-10T15:00:00Z",
            "materials": [],
            "associatedWithDeveloper": False,
        }
    ]
    with patch("apps.integrations.views.fetch_classroom_announcements", return_value=fake_anns):
        r = client.get(f"/api/integrations/classroom/courses/{curso.client_id}/announcements/")
        assert r.status_code == 200
        assert r.json()["announcements"][0]["text"] == "Bienvenidos al curso"

    # Publicar sin confirmación -> 400
    assert (
        client.post(
            f"/api/integrations/classroom/courses/{curso.client_id}/announcements/create/",
            data={"text": "Aviso", "state": "PUBLISHED", "confirmed": False},
            content_type="application/json",
        ).status_code
        == 400
    )

    with patch(
        "apps.integrations.views.create_classroom_announcement",
        return_value={"id": "ann-2", "text": "Borrador", "state": "DRAFT", "alternateLink": ""},
    ):
        r_ok = client.post(
            f"/api/integrations/classroom/courses/{curso.client_id}/announcements/create/",
            data={"text": "Borrador", "state": "DRAFT"},
            content_type="application/json",
        )
        assert r_ok.status_code == 201
        assert r_ok.json()["id"] == "ann-2"

    # Editar y publicar con confirmación
    with patch(
        "apps.integrations.views.update_classroom_announcement",
        return_value={"id": "ann-2", "text": "Editado", "state": "PUBLISHED", "alternateLink": ""},
    ):
        r_patch = client.patch(
            f"/api/integrations/classroom/courses/{curso.client_id}/announcements/ann-2/",
            data={"text": "Editado", "state": "PUBLISHED", "confirmed": True},
            content_type="application/json",
        )
        assert r_patch.status_code == 200
        assert r_patch.json()["state"] == "PUBLISHED"

    # Borrar sin confirmed=true -> 400
    assert (
        client.delete(
            f"/api/integrations/classroom/courses/{curso.client_id}/announcements/ann-2/"
        ).status_code
        == 400
    )

    with patch("apps.integrations.views.delete_classroom_announcement"):
        assert (
            client.delete(
                f"/api/integrations/classroom/courses/{curso.client_id}/announcements/ann-2/?confirmed=true"
            ).status_code
            == 204
        )
