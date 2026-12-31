import pytest
from django.test import Client

from apps.accounts.models import Docente


def _create_docente(username: str, email: str) -> Docente:
    return Docente.objects.create_user(
        username=username,
        email=email,
        password="test-password-123",
    )


@pytest.mark.django_db
def test_docente_isolation_across_endpoints():
    doc_a = _create_docente("doca", "doca@ejemplo.edu")
    doc_b = _create_docente("docb", "docb@ejemplo.edu")

    client_a = Client()
    client_b = Client()
    client_a.force_login(doc_a)
    client_b.force_login(doc_b)

    # Doc A crea un curso y un estudiante con IDs de texto
    r_create = client_a.post(
        "/api/cursos/",
        data={
            "id": "cur-mat-1",
            "asignatura": "Matemática I",
            "grupo": "IMS-1A",
            "anioAcademico": 2027,
            "modalidad": "Presencial",
            "regimen": "IC",
            "carrera": "Mecatrónica",
            "temario": [{"id": "t1", "titulo": "Productos notables", "hecho": False}],
            "materiales": [],
            "configuracionNotas": {"notaMaxima": 100, "notaMinimaAprobacion": 60, "cortes": []},
        },
        content_type="application/json",
    )
    assert r_create.status_code == 201
    assert r_create.json()["id"] == "cur-mat-1"
    assert r_create.json()["anioAcademico"] == 2027

    r_est = client_a.post(
        "/api/estudiantes/",
        data={
            "id": "est-fic-1",
            "carnet": "2026-0101",
            "nombres": "Lucía",
            "apellidos": "Alvarado",
            "activo": True,
        },
        content_type="application/json",
    )
    assert r_est.status_code == 201

    # Doc B NO puede listar, leer, editar ni borrar registros de Doc A
    assert client_b.get("/api/cursos/").json() == []
    assert client_b.get("/api/cursos/cur-mat-1/").status_code == 404
    assert (
        client_b.patch(
            "/api/cursos/cur-mat-1/",
            data={"asignatura": "Hackeada"},
            content_type="application/json",
        ).status_code
        == 404
    )
    assert client_b.delete("/api/cursos/cur-mat-1/").status_code == 404
    assert client_b.get("/api/estudiantes/est-fic-1/").status_code == 404

    # Doc B puede tener su propio registro con el mismo `client_id` sin colisionar
    r_b = client_b.post(
        "/api/cursos/",
        data={"id": "cur-mat-1", "asignatura": "Cálculo B", "grupo": "G2"},
        content_type="application/json",
    )
    assert r_b.status_code == 201
    assert client_a.get("/api/cursos/cur-mat-1/").json()["asignatura"] == "Matemática I"
    assert client_b.get("/api/cursos/cur-mat-1/").json()["asignatura"] == "Cálculo B"


@pytest.mark.django_db
def test_backup_import_is_idempotent():
    doc = _create_docente("docimp", "docimp@ejemplo.edu")
    client = Client()
    client.force_login(doc)

    payload = {
        "version": 2,
        "cursos": [
            {"id": "cur-1", "asignatura": "Álgebra", "grupo": "G1", "anioAcademico": 2026}
        ],
        "bloques": [
            {"id": "blq-1", "cursoId": "cur-1", "dia": 1, "horario": "08:00–09:40", "aula": "A-1"}
        ],
        "estudiantes": [
            {"id": "est-1", "nombres": "Mateo", "apellidos": "Castillo", "activo": True}
        ],
        "inscripciones": [
            {"id": "ins-1", "cursoId": "cur-1", "estudianteId": "est-1", "estado": "activo"}
        ],
        "actividadesEvaluadas": [
            {
                "id": "act-1",
                "cursoId": "cur-1",
                "corteId": "c1",
                "titulo": "Taller 1",
                "puntajeMaximo": 100,
                "ponderacion": 25,
            }
        ],
        "calificaciones": [
            {
                "id": "cal-1",
                "actividadId": "act-1",
                "estudianteId": "est-1",
                "cursoId": "cur-1",
                "puntaje": 90,
                "estado": "calificada",
            }
        ],
        "tareas": [{"id": "tar-1", "claseId": "cur-1", "titulo": "Guía 1"}],
        "syllabi": [{"id": "syl-1", "asignatura": "Álgebra", "unidades": []}],
        "planes": [{"id": "pln-1", "claseId": "cur-1", "asignatura": "Álgebra", "estado": "borrador"}],
        "ajustes": {"id": "app", "theme": "dark", "density": "compact"},
    }

    r1 = client.post("/api/backup/import/", data=payload, content_type="application/json")
    r2 = client.post("/api/backup/import/", data=payload, content_type="application/json")
    assert r1.status_code == 200
    assert r2.status_code == 200

    assert len(client.get("/api/cursos/").json()) == 1
    assert len(client.get("/api/estudiantes/").json()) == 1
    assert len(client.get("/api/calificaciones/").json()) == 1
    assert len(client.get("/api/planes/").json()) == 1
    assert len(client.get("/api/ajustes/").json()) == 1


@pytest.mark.django_db
def test_crud_estudiantes_y_notas_via_http_repo_pattern():
    doc = _create_docente("doccrud", "doccrud@ejemplo.edu")
    client = Client()
    client.force_login(doc)

    # Crear y editar estudiante con POST (update_or_create usado por HttpBaseCrud.save)
    est_create = client.post(
        "/api/estudiantes/",
        data={"id": "est-t3", "carnet": "2026-99", "nombres": "Ana", "apellidos": "Prueba", "activo": True},
        content_type="application/json",
    )
    assert est_create.status_code == 201
    est_edit = client.post(
        "/api/estudiantes/",
        data={"id": "est-t3", "carnet": "2026-99", "nombres": "Ana Sofía", "apellidos": "Prueba", "activo": True},
        content_type="application/json",
    )
    assert est_edit.status_code == 201
    assert client.get("/api/estudiantes/est-t3/").json()["nombres"] == "Ana Sofía"

    # Crear actividad y nota, editar nota, borrar ambas
    r_act = client.post(
        "/api/actividades-evaluadas/",
        data={
            "id": "act-t3",
            "cursoId": "cur-t3",
            "corteId": "c1",
            "titulo": "Quiz",
            "puntajeMaximo": 100,
            "ponderacion": 20,
        },
        content_type="application/json",
    )
    assert r_act.status_code == 201

    r_cal = client.post(
        "/api/calificaciones/",
        data={
            "id": "cal-t3",
            "actividadId": "act-t3",
            "estudianteId": "est-t3",
            "cursoId": "cur-t3",
            "puntaje": 75,
            "estado": "calificada",
        },
        content_type="application/json",
    )
    assert r_cal.status_code == 201

    r_cal_edit = client.post(
        "/api/calificaciones/",
        data={
            "id": "cal-t3",
            "actividadId": "act-t3",
            "estudianteId": "est-t3",
            "cursoId": "cur-t3",
            "puntaje": 91.5,
            "estado": "calificada",
        },
        content_type="application/json",
    )
    assert r_cal_edit.status_code == 201
    assert client.get("/api/calificaciones/cal-t3/").json()["puntaje"] == 91.5

    assert client.delete("/api/calificaciones/cal-t3/").status_code == 204
    assert client.delete("/api/actividades-evaluadas/act-t3/").status_code == 204
    assert client.delete("/api/estudiantes/est-t3/").status_code == 204
    assert client.get("/api/estudiantes/").json() == []
    assert client.get("/api/calificaciones/").json() == []

