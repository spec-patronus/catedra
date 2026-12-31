import re
from datetime import datetime, timedelta, timezone
from typing import Any

from django.conf import settings
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError

from apps.accounts.models import GoogleCredential

DRIVE_FILE_SCOPE = "https://www.googleapis.com/auth/drive.file"


def get_google_credentials(docente) -> Credentials:
    """Construye google.oauth2.credentials.Credentials desde los tokens cifrados del docente."""
    try:
        gc: GoogleCredential = docente.google_credential
    except GoogleCredential.DoesNotExist as exc:
        raise ValueError("El docente no tiene una cuenta de Google vinculada.") from exc

    access_token = gc.get_access_token()
    refresh_token = gc.get_refresh_token()
    if not access_token and not refresh_token:
        raise ValueError("No hay tokens de Google disponibles para este docente.")

    return Credentials(
        token=access_token or None,
        refresh_token=refresh_token or None,
        token_uri="https://oauth2.googleapis.com/token",
        client_id=settings.GOOGLE_CLIENT_ID,
        client_secret=settings.GOOGLE_CLIENT_SECRET,
        scopes=gc.scopes or settings.GOOGLE_OAUTH_SCOPES,
    )


MANAGUA_UTC_OFFSET = timedelta(hours=-6)


def _format_due_date(due_date: dict[str, Any] | None) -> str:
    if not isinstance(due_date, dict):
        return ""
    year = due_date.get("year")
    month = due_date.get("month")
    day = due_date.get("day")
    if year and month and day:
        return f"{int(year):04d}-{int(month):02d}-{int(day):02d}"
    return ""


def _utc_due_to_managua_date(
    due_date: dict[str, Any] | None,
    due_time: dict[str, Any] | None,
) -> str:
    """Convierte fecha/hora UTC de Classroom a fecha local YYYY-MM-DD en America/Managua (UTC-6)."""
    if not isinstance(due_date, dict):
        return ""
    year, month, day = due_date.get("year"), due_date.get("month"), due_date.get("day")
    if not (year and month and day):
        return ""
    if not isinstance(due_time, dict):
        return f"{int(year):04d}-{int(month):02d}-{int(day):02d}"
    hh = int(due_time.get("hours") or 0)
    mm = int(due_time.get("minutes") or 0)
    utc_dt = datetime(int(year), int(month), int(day), hh, mm, tzinfo=timezone.utc)
    local_dt = utc_dt + MANAGUA_UTC_OFFSET
    return local_dt.strftime("%Y-%m-%d")


def fetch_classroom_courses_and_students(docente) -> list[dict[str, Any]]:
    """Obtiene cursos, estudiantes y tareas (courseWork) desde Google Classroom."""
    creds = get_google_credentials(docente)
    service = build("classroom", "v1", credentials=creds, cache_discovery=False)

    courses_raw: list[dict[str, Any]] = []
    page_token: str | None = None
    while True:
        courses_resp = (
            service.courses()
            .list(
                teacherId="me",
                courseStates=["ACTIVE", "PROVISIONED"],
                pageToken=page_token,
            )
            .execute(num_retries=2)
        )
        courses_raw.extend(courses_resp.get("courses", []))
        page_token = courses_resp.get("nextPageToken")
        if not page_token:
            break

    result: list[dict[str, Any]] = []
    for c in courses_raw:
        cid = c.get("id", "")
        students: list[dict[str, Any]] = []
        tareas: list[dict[str, Any]] = []
        advertencias: list[str] = []

        try:
            st_token: str | None = None
            while True:
                students_resp = (
                    service.courses()
                    .students()
                    .list(courseId=cid, pageToken=st_token)
                    .execute(num_retries=2)
                )
                for s in students_resp.get("students", []):
                    profile = s.get("profile", {})
                    name = profile.get("name", {})
                    students.append(
                        {
                            "classroomUserId": s.get("userId", ""),
                            "nombres": name.get("givenName", ""),
                            "apellidos": name.get("familyName", ""),
                            "correo": profile.get("emailAddress", ""),
                        }
                    )
                st_token = students_resp.get("nextPageToken")
                if not st_token:
                    break
        except HttpError as exc:
            advertencias.append(f"No se pudieron leer estudiantes: {exc.reason}")

        try:
            cw_token: str | None = None
            while True:
                cw_resp = (
                    service.courses()
                    .courseWork()
                    .list(
                        courseId=cid,
                        courseWorkStates=["DRAFT", "PUBLISHED"],
                        pageToken=cw_token,
                    )
                    .execute(num_retries=2)
                )
                for cw in cw_resp.get("courseWork", []):
                    cw_id = cw.get("id", "")
                    if not cw_id:
                        continue
                    tareas.append(
                        {
                            "classroomCourseWorkId": cw_id,
                            "titulo": cw.get("title", "Tarea sin título"),
                            "estado": cw.get("state", "PUBLISHED"),
                            "puntajeMaximo": cw.get("maxPoints", 100) or 100,
                            "fechaEntrega": _utc_due_to_managua_date(
                                cw.get("dueDate"), cw.get("dueTime")
                            ),
                            "dueDate": _format_due_date(cw.get("dueDate")),
                            "dueTime": _format_due_time(cw.get("dueTime")),
                            "tipo": cw.get("workType", "ASSIGNMENT"),
                            "alternateLink": cw.get("alternateLink", ""),
                        }
                    )
                cw_token = cw_resp.get("nextPageToken")
                if not cw_token:
                    break
        except HttpError as exc:
            advertencias.append(f"No se pudieron leer tareas: {exc.reason}")

        result.append(
            {
                "classroomId": cid,
                "asignatura": c.get("name", ""),
                "grupo": c.get("section", "") or "",
                "room": c.get("room", "") or "",
                "descriptionHeading": c.get("descriptionHeading", "") or "",
                "description": c.get("description", "") or "",
                "descripcion": c.get("descriptionHeading", "") or "",
                "courseState": c.get("courseState", "ACTIVE"),
                "alternateLink": c.get("alternateLink", "") or "",
                "updateTime": c.get("updateTime", "") or "",
                "estudiantes": students,
                "tareas": tareas,
                "advertencias": advertencias,
            }
        )
    return result


def push_grade_to_classroom(
    docente,
    classroom_course_id: str,
    classroom_course_work_id: str,
    classroom_user_id: str,
    grade: float,
) -> dict[str, Any]:
    """Envía una calificación a una tarea de Google Classroom (draftGrade + assignedGrade)."""
    creds = get_google_credentials(docente)
    service = build("classroom", "v1", credentials=creds, cache_discovery=False)
    subs = (
        service.courses()
        .courseWork()
        .studentSubmissions()
        .list(
            courseId=classroom_course_id,
            courseWorkId=classroom_course_work_id,
            userId=classroom_user_id,
        )
        .execute()
        .get("studentSubmissions", [])
    )
    if not subs:
        raise ValueError("No se encontró entrega en Classroom para este estudiante.")
    sub_id = subs[0]["id"]
    return (
        service.courses()
        .courseWork()
        .studentSubmissions()
        .patch(
            courseId=classroom_course_id,
            courseWorkId=classroom_course_work_id,
            id=sub_id,
            updateMask="assignedGrade,draftGrade",
            body={"assignedGrade": grade, "draftGrade": grade},
        )
        .execute()
    )


def _format_due_time(due_time: dict[str, Any] | None) -> str:
    if not isinstance(due_time, dict):
        return ""
    hours = due_time.get("hours")
    minutes = due_time.get("minutes")
    if hours is None and minutes is None:
        return ""
    return f"{int(hours or 0):02d}:{int(minutes or 0):02d}"


def _normalize_materials(materials: list[dict[str, Any]] | None) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for m in materials or []:
        if "driveFile" in m:
            df = m["driveFile"].get("driveFile", {})
            out.append(
                {
                    "kind": "drive",
                    "id": df.get("id", ""),
                    "title": df.get("title", "Archivo de Drive"),
                    "url": df.get("alternateLink", ""),
                    "thumbnailUrl": df.get("thumbnailUrl", ""),
                    "shareMode": m["driveFile"].get("shareMode", ""),
                }
            )
        elif "youtubeVideo" in m:
            yt = m["youtubeVideo"]
            out.append(
                {
                    "kind": "youtube",
                    "id": yt.get("id", ""),
                    "title": yt.get("title", "Video de YouTube"),
                    "url": yt.get("alternateLink", ""),
                    "thumbnailUrl": yt.get("thumbnailUrl", ""),
                }
            )
        elif "link" in m:
            lk = m["link"]
            out.append(
                {
                    "kind": "link",
                    "title": lk.get("title") or lk.get("url") or "Enlace",
                    "url": lk.get("url", ""),
                    "thumbnailUrl": lk.get("thumbnailUrl", ""),
                }
            )
        elif "form" in m:
            fm = m["form"]
            out.append(
                {
                    "kind": "form",
                    "title": fm.get("title", "Formulario"),
                    "url": fm.get("formUrl", ""),
                    "thumbnailUrl": fm.get("thumbnailUrl", ""),
                }
            )
    return out


def fetch_classroom_work(docente, classroom_course_id: str) -> dict[str, Any]:
    """Obtiene temas, tareas (courseWork) y materiales (courseWorkMaterials) en solo lectura."""
    creds = get_google_credentials(docente)
    service = build("classroom", "v1", credentials=creds, cache_discovery=False)

    advertencias: list[str] = []
    missing_scopes: list[str] = []
    topics_by_id: dict[str, str] = {}
    topics_order: list[str] = []

    try:
        token: str | None = None
        while True:
            resp = (
                service.courses()
                .topics()
                .list(courseId=classroom_course_id, pageToken=token)
                .execute(num_retries=2)
            )
            for tp in resp.get("topic", []):
                tid = tp.get("topicId", "")
                if tid:
                    topics_by_id[tid] = tp.get("name", "Tema")
                    topics_order.append(tid)
            token = resp.get("nextPageToken")
            if not token:
                break
    except HttpError as exc:
        if getattr(exc.resp, "status", 0) == 403:
            missing_scopes.append("https://www.googleapis.com/auth/classroom.topics.readonly")
            advertencias.append("Falta permiso para leer temas (classroom.topics.readonly).")
        else:
            advertencias.append(f"No se pudieron leer los temas: {exc.reason}")

    items: list[dict[str, Any]] = []

    try:
        token = None
        while True:
            resp = (
                service.courses()
                .courseWork()
                .list(
                    courseId=classroom_course_id,
                    courseWorkStates=["DRAFT", "PUBLISHED"],
                    pageToken=token,
                )
                .execute(num_retries=2)
            )
            for cw in resp.get("courseWork", []):
                items.append(
                    {
                        "id": cw.get("id", ""),
                        "itemType": "courseWork",
                        "workType": cw.get("workType", "ASSIGNMENT"),
                        "title": cw.get("title", "Sin título"),
                        "description": cw.get("description", "") or "",
                        "state": cw.get("state", "PUBLISHED"),
                        "topicId": cw.get("topicId") or "",
                        "dueDate": _format_due_date(cw.get("dueDate")),
                        "dueTime": _format_due_time(cw.get("dueTime")),
                        "maxPoints": cw.get("maxPoints"),
                        "alternateLink": cw.get("alternateLink", "") or "",
                        "materials": _normalize_materials(cw.get("materials")),
                        "associatedWithDeveloper": bool(cw.get("associatedWithDeveloper", False)),
                        "updateTime": cw.get("updateTime", "") or "",
                    }
                )
            token = resp.get("nextPageToken")
            if not token:
                break
    except HttpError as exc:
        if getattr(exc.resp, "status", 0) == 403:
            missing_scopes.append("https://www.googleapis.com/auth/classroom.coursework.students")
        advertencias.append(f"No se pudieron leer las tareas: {exc.reason}")

    try:
        token = None
        while True:
            resp = (
                service.courses()
                .courseWorkMaterials()
                .list(
                    courseId=classroom_course_id,
                    courseWorkMaterialStates=["DRAFT", "PUBLISHED"],
                    pageToken=token,
                )
                .execute(num_retries=2)
            )
            for mat in resp.get("courseWorkMaterial", []):
                items.append(
                    {
                        "id": mat.get("id", ""),
                        "itemType": "material",
                        "workType": "MATERIAL",
                        "title": mat.get("title", "Material sin título"),
                        "description": mat.get("description", "") or "",
                        "state": mat.get("state", "PUBLISHED"),
                        "topicId": mat.get("topicId") or "",
                        "dueDate": "",
                        "dueTime": "",
                        "maxPoints": None,
                        "alternateLink": mat.get("alternateLink", "") or "",
                        "materials": _normalize_materials(mat.get("materials")),
                        "associatedWithDeveloper": bool(mat.get("associatedWithDeveloper", False)),
                        "updateTime": mat.get("updateTime", "") or "",
                    }
                )
            token = resp.get("nextPageToken")
            if not token:
                break
    except HttpError as exc:
        if getattr(exc.resp, "status", 0) == 403:
            missing_scopes.append(
                "https://www.googleapis.com/auth/classroom.courseworkmaterials.readonly"
            )
            advertencias.append(
                "Falta permiso para leer materiales (classroom.courseworkmaterials.readonly)."
            )
        else:
            advertencias.append(f"No se pudieron leer los materiales: {exc.reason}")

    # Agrupar por tema respetando orden y dejando "Sin tema" al final
    grouped: dict[str, list[dict[str, Any]]] = {}
    for it in items:
        key = it["topicId"] if it["topicId"] and it["topicId"] in topics_by_id else "__none__"
        grouped.setdefault(key, []).append(it)

    temas: list[dict[str, Any]] = []
    for tid in topics_order:
        if tid in grouped:
            temas.append({"id": tid, "nombre": topics_by_id[tid], "items": grouped[tid]})
    if "__none__" in grouped:
        temas.append({"id": "__none__", "nombre": "Sin tema", "items": grouped["__none__"]})

    return {
        "temas": temas,
        "totalItems": len(items),
        "advertencias": advertencias,
        "missingScopes": missing_scopes,
    }


def _build_api_materials(materials: list[dict[str, Any]] | None) -> list[dict[str, Any]]:
    built: list[dict[str, Any]] = []
    for m in materials or []:
        kind = str(m.get("kind") or "").strip().lower()
        raw_url = str(m.get("url") or m.get("id") or "").strip()
        if not raw_url:
            continue
        if kind == "link":
            built.append({"link": {"url": raw_url}})
        elif kind == "drive":
            match = re.search(r"/d/([a-zA-Z0-9_-]+)|[?&]id=([a-zA-Z0-9_-]+)", raw_url)
            file_id = (match.group(1) or match.group(2)) if match else raw_url
            built.append(
                {"driveFile": {"driveFile": {"id": file_id}, "shareMode": "VIEW"}}
            )
        elif kind == "youtube":
            match = re.search(
                r"(?:v=|youtu\.be/|embed/)([a-zA-Z0-9_-]{6,})", raw_url
            )
            video_id = match.group(1) if match else raw_url
            built.append({"youtubeVideo": {"id": video_id}})
    return built


def _parse_due_fields(due_date: str | None, due_time: str | None) -> dict[str, Any]:
    out: dict[str, Any] = {}
    if due_date and re.match(r"^\d{4}-\d{2}-\d{2}$", due_date):
        y, mo, d = due_date.split("-")
        out["dueDate"] = {"year": int(y), "month": int(mo), "day": int(d)}
        if due_time and re.match(r"^\d{2}:\d{2}$", due_time):
            hh, mm = due_time.split(":")
            out["dueTime"] = {"hours": int(hh), "minutes": int(mm)}
        else:
            out["dueTime"] = {"hours": 23, "minutes": 59}
    return out


def create_classroom_work_item(
    docente,
    classroom_course_id: str,
    payload: dict[str, Any],
) -> dict[str, Any]:
    """Crea una tarea (ASSIGNMENT) o material en Google Classroom con adjuntos."""
    creds = get_google_credentials(docente)
    service = build("classroom", "v1", credentials=creds, cache_discovery=False)

    item_type = str(payload.get("itemType") or "courseWork")
    state = "PUBLISHED" if payload.get("state") == "PUBLISHED" else "DRAFT"
    title = str(payload.get("title") or "").strip()
    description = str(payload.get("description") or "").strip()
    topic_id = str(payload.get("topicId") or "").strip()
    materials = _build_api_materials(payload.get("materials"))

    body: dict[str, Any] = {"title": title, "state": state}
    if description:
        body["description"] = description
    if topic_id:
        body["topicId"] = topic_id
    if materials:
        body["materials"] = materials

    if item_type == "material":
        return (
            service.courses()
            .courseWorkMaterials()
            .create(courseId=classroom_course_id, body=body)
            .execute(num_retries=2)
        )

    body["workType"] = "ASSIGNMENT"
    if payload.get("maxPoints") is not None and str(payload.get("maxPoints")) != "":
        body["maxPoints"] = float(payload["maxPoints"])
    body.update(_parse_due_fields(payload.get("dueDate"), payload.get("dueTime")))
    return (
        service.courses()
        .courseWork()
        .create(courseId=classroom_course_id, body=body)
        .execute(num_retries=2)
    )


def update_classroom_work_item(
    docente,
    classroom_course_id: str,
    item_type: str,
    item_id: str,
    payload: dict[str, Any],
) -> dict[str, Any]:
    """Actualiza o publica una tarea/material creada por la app en Google Classroom."""
    creds = get_google_credentials(docente)
    service = build("classroom", "v1", credentials=creds, cache_discovery=False)

    body: dict[str, Any] = {}
    masks: list[str] = []

    if "title" in payload:
        body["title"] = str(payload["title"]).strip()
        masks.append("title")
    if "description" in payload:
        body["description"] = str(payload["description"]).strip()
        masks.append("description")
    if "state" in payload and payload["state"] in ("DRAFT", "PUBLISHED"):
        body["state"] = payload["state"]
        masks.append("state")
    if "topicId" in payload:
        body["topicId"] = str(payload.get("topicId") or "")
        masks.append("topicId")

    if item_type == "material":
        return (
            service.courses()
            .courseWorkMaterials()
            .patch(
                courseId=classroom_course_id,
                id=item_id,
                updateMask=",".join(masks),
                body=body,
            )
            .execute(num_retries=2)
        )

    if "maxPoints" in payload and payload["maxPoints"] is not None:
        body["maxPoints"] = float(payload["maxPoints"])
        masks.append("maxPoints")
    if "dueDate" in payload:
        due = _parse_due_fields(payload.get("dueDate"), payload.get("dueTime"))
        body.update(due)
        if "dueDate" in due:
            masks.append("dueDate")
        if "dueTime" in due:
            masks.append("dueTime")

    return (
        service.courses()
        .courseWork()
        .patch(
            courseId=classroom_course_id,
            id=item_id,
            updateMask=",".join(masks),
            body=body,
        )
        .execute(num_retries=2)
    )


def delete_classroom_work_item(
    docente,
    classroom_course_id: str,
    item_type: str,
    item_id: str,
) -> None:
    """Elimina una tarea o material creado por la app en Google Classroom."""
    creds = get_google_credentials(docente)
    service = build("classroom", "v1", credentials=creds, cache_discovery=False)
    if item_type == "material":
        service.courses().courseWorkMaterials().delete(
            courseId=classroom_course_id, id=item_id
        ).execute(num_retries=2)
    else:
        service.courses().courseWork().delete(
            courseId=classroom_course_id, id=item_id
        ).execute(num_retries=2)


def update_classroom_course(
    docente,
    classroom_course_id: str,
    payload: dict[str, Any],
) -> dict[str, Any]:
    """Actualiza metadatos editables de un curso en Google Classroom."""
    creds = get_google_credentials(docente)
    service = build("classroom", "v1", credentials=creds, cache_discovery=False)

    field_map = {
        "name": "name",
        "section": "section",
        "room": "room",
        "descriptionHeading": "descriptionHeading",
        "description": "description",
    }
    body: dict[str, Any] = {}
    masks: list[str] = []
    for src, dst in field_map.items():
        if src in payload:
            body[dst] = str(payload.get(src) or "").strip()
            masks.append(dst)

    if not masks:
        raise ValueError("No se enviaron campos editables para actualizar en Classroom.")

    return (
        service.courses()
        .patch(
            id=classroom_course_id,
            updateMask=",".join(masks),
            body=body,
        )
        .execute(num_retries=2)
    )


def fetch_classroom_people(docente, classroom_course_id: str) -> dict[str, Any]:
    """Obtiene docentes, estudiantes e invitaciones pendientes de un curso en Classroom."""
    creds = get_google_credentials(docente)
    service = build("classroom", "v1", credentials=creds, cache_discovery=False)

    advertencias: list[str] = []
    teachers: list[dict[str, Any]] = []
    students: list[dict[str, Any]] = []
    invitations: list[dict[str, Any]] = []

    try:
        token: str | None = None
        while True:
            resp = (
                service.courses()
                .teachers()
                .list(courseId=classroom_course_id, pageToken=token)
                .execute(num_retries=2)
            )
            for t in resp.get("teachers", []):
                profile = t.get("profile", {})
                name = profile.get("name", {})
                teachers.append(
                    {
                        "userId": t.get("userId", ""),
                        "nombres": name.get("givenName", ""),
                        "apellidos": name.get("familyName", ""),
                        "nombreCompleto": name.get("fullName", "")
                        or f"{name.get('givenName', '')} {name.get('familyName', '')}".strip(),
                        "correo": profile.get("emailAddress", ""),
                        "photoUrl": profile.get("photoUrl", ""),
                    }
                )
            token = resp.get("nextPageToken")
            if not token:
                break
    except HttpError as exc:
        advertencias.append(f"No se pudieron leer docentes: {exc.reason}")

    try:
        token = None
        while True:
            resp = (
                service.courses()
                .students()
                .list(courseId=classroom_course_id, pageToken=token)
                .execute(num_retries=2)
            )
            for s in resp.get("students", []):
                profile = s.get("profile", {})
                name = profile.get("name", {})
                students.append(
                    {
                        "userId": s.get("userId", ""),
                        "nombres": name.get("givenName", ""),
                        "apellidos": name.get("familyName", ""),
                        "nombreCompleto": name.get("fullName", "")
                        or f"{name.get('givenName', '')} {name.get('familyName', '')}".strip(),
                        "correo": profile.get("emailAddress", ""),
                        "photoUrl": profile.get("photoUrl", ""),
                        "estado": "INSCRITO",
                    }
                )
            token = resp.get("nextPageToken")
            if not token:
                break
    except HttpError as exc:
        advertencias.append(f"No se pudieron leer estudiantes: {exc.reason}")

    try:
        token = None
        while True:
            resp = (
                service.invitations()
                .list(courseId=classroom_course_id, pageToken=token)
                .execute(num_retries=2)
            )
            for inv in resp.get("invitations", []):
                invitations.append(
                    {
                        "id": inv.get("id", ""),
                        "userId": inv.get("userId", ""),
                        "role": inv.get("role", "STUDENT"),
                        "estado": "PENDIENTE",
                    }
                )
            token = resp.get("nextPageToken")
            if not token:
                break
    except HttpError as exc:
        advertencias.append(f"No se pudieron leer invitaciones pendientes: {exc.reason}")

    return {
        "teachers": teachers,
        "students": students,
        "invitations": invitations,
        "advertencias": advertencias,
    }


def invite_classroom_person(
    docente,
    classroom_course_id: str,
    email: str,
    role: str = "STUDENT",
) -> dict[str, Any]:
    """Envía una invitación de estudiante o docente en Google Classroom."""
    creds = get_google_credentials(docente)
    service = build("classroom", "v1", credentials=creds, cache_discovery=False)
    safe_role = "TEACHER" if role == "TEACHER" else "STUDENT"
    return (
        service.invitations()
        .create(
            body={
                "courseId": classroom_course_id,
                "userId": email.strip(),
                "role": safe_role,
            }
        )
        .execute(num_retries=2)
    )


def remove_classroom_student(docente, classroom_course_id: str, user_id: str) -> None:
    """Retira un estudiante de un curso en Google Classroom."""
    creds = get_google_credentials(docente)
    service = build("classroom", "v1", credentials=creds, cache_discovery=False)
    service.courses().students().delete(
        courseId=classroom_course_id, userId=user_id
    ).execute(num_retries=2)


def delete_classroom_invitation(docente, invitation_id: str) -> None:
    """Cancela una invitación pendiente en Google Classroom."""
    creds = get_google_credentials(docente)
    service = build("classroom", "v1", credentials=creds, cache_discovery=False)
    service.invitations().delete(id=invitation_id).execute(num_retries=2)


def fetch_classroom_submissions(
    docente,
    classroom_course_id: str,
    course_work_id: str,
) -> list[dict[str, Any]]:
    """Obtiene entregas (studentSubmissions) enriquecidas con nombre/correo del estudiante."""
    creds = get_google_credentials(docente)
    service = build("classroom", "v1", credentials=creds, cache_discovery=False)

    students_map: dict[str, dict[str, str]] = {}
    try:
        token: str | None = None
        while True:
            st_resp = (
                service.courses()
                .students()
                .list(courseId=classroom_course_id, pageToken=token)
                .execute(num_retries=2)
            )
            for s in st_resp.get("students", []):
                profile = s.get("profile", {})
                name = profile.get("name", {})
                students_map[s.get("userId", "")] = {
                    "name": name.get("fullName", "")
                    or f"{name.get('givenName', '')} {name.get('familyName', '')}".strip()
                    or s.get("userId", ""),
                    "email": profile.get("emailAddress", ""),
                }
            token = st_resp.get("nextPageToken")
            if not token:
                break
    except HttpError:
        pass

    submissions: list[dict[str, Any]] = []
    token = None
    while True:
        resp = (
            service.courses()
            .courseWork()
            .studentSubmissions()
            .list(
                courseId=classroom_course_id,
                courseWorkId=course_work_id,
                pageToken=token,
            )
            .execute(num_retries=2)
        )
        for sub in resp.get("studentSubmissions", []):
            uid = sub.get("userId", "")
            st = students_map.get(uid, {"name": uid, "email": ""})
            assignment = sub.get("assignmentSubmission", {}) or {}
            submissions.append(
                {
                    "id": sub.get("id", ""),
                    "userId": uid,
                    "studentName": st["name"],
                    "studentEmail": st["email"],
                    "state": sub.get("state", "CREATED"),
                    "draftGrade": sub.get("draftGrade"),
                    "assignedGrade": sub.get("assignedGrade"),
                    "late": bool(sub.get("late", False)),
                    "updateTime": sub.get("updateTime", ""),
                    "alternateLink": sub.get("alternateLink", ""),
                    "attachments": _normalize_materials(assignment.get("attachments")),
                    "associatedWithDeveloper": bool(sub.get("associatedWithDeveloper", False)),
                }
            )
        token = resp.get("nextPageToken")
        if not token:
            break

    submissions.sort(key=lambda x: (x["studentName"] or "").lower())
    return submissions


def grade_classroom_submission(
    docente,
    classroom_course_id: str,
    course_work_id: str,
    submission_id: str,
    draft_grade: float,
    assigned_grade: float | None = None,
) -> dict[str, Any]:
    """Asigna borrador de nota (y opcionalmente nota final) a una entrega en Classroom."""
    creds = get_google_credentials(docente)
    service = build("classroom", "v1", credentials=creds, cache_discovery=False)
    body: dict[str, Any] = {"draftGrade": draft_grade}
    masks = ["draftGrade"]
    if assigned_grade is not None:
        body["assignedGrade"] = assigned_grade
        masks.append("assignedGrade")
    return (
        service.courses()
        .courseWork()
        .studentSubmissions()
        .patch(
            courseId=classroom_course_id,
            courseWorkId=course_work_id,
            id=submission_id,
            updateMask=",".join(masks),
            body=body,
        )
        .execute(num_retries=2)
    )


def return_classroom_submission(
    docente,
    classroom_course_id: str,
    course_work_id: str,
    submission_id: str,
) -> dict[str, Any]:
    """Devuelve una entrega calificada al estudiante en Google Classroom."""
    creds = get_google_credentials(docente)
    service = build("classroom", "v1", credentials=creds, cache_discovery=False)
    return (
        service.courses()
        .courseWork()
        .studentSubmissions()
        .return_(
            courseId=classroom_course_id,
            courseWorkId=course_work_id,
            id=submission_id,
            body={},
        )
        .execute(num_retries=2)
    )


def fetch_classroom_announcements(
    docente,
    classroom_course_id: str,
) -> list[dict[str, Any]]:
    """Obtiene anuncios (Novedades) de un curso en Google Classroom."""
    creds = get_google_credentials(docente)
    service = build("classroom", "v1", credentials=creds, cache_discovery=False)

    items: list[dict[str, Any]] = []
    token: str | None = None
    while True:
        resp = (
            service.courses()
            .announcements()
            .list(
                courseId=classroom_course_id,
                announcementStates=["DRAFT", "PUBLISHED"],
                pageToken=token,
            )
            .execute(num_retries=2)
        )
        for ann in resp.get("announcements", []):
            items.append(
                {
                    "id": ann.get("id", ""),
                    "text": ann.get("text", "") or "",
                    "state": ann.get("state", "PUBLISHED"),
                    "alternateLink": ann.get("alternateLink", "") or "",
                    "creationTime": ann.get("creationTime", "") or "",
                    "updateTime": ann.get("updateTime", "") or "",
                    "materials": _normalize_materials(ann.get("materials")),
                    "associatedWithDeveloper": bool(ann.get("associatedWithDeveloper", False)),
                }
            )
        token = resp.get("nextPageToken")
        if not token:
            break
    return items


def create_classroom_announcement(
    docente,
    classroom_course_id: str,
    payload: dict[str, Any],
) -> dict[str, Any]:
    """Crea un anuncio en Google Classroom (por defecto como borrador)."""
    creds = get_google_credentials(docente)
    service = build("classroom", "v1", credentials=creds, cache_discovery=False)

    text = str(payload.get("text") or "").strip()
    if not text:
        raise ValueError("El texto del anuncio es obligatorio.")
    state = "PUBLISHED" if payload.get("state") == "PUBLISHED" else "DRAFT"
    body: dict[str, Any] = {"text": text, "state": state}
    materials = _build_api_materials(payload.get("materials"))
    if materials:
        body["materials"] = materials

    return (
        service.courses()
        .announcements()
        .create(courseId=classroom_course_id, body=body)
        .execute(num_retries=2)
    )


def update_classroom_announcement(
    docente,
    classroom_course_id: str,
    announcement_id: str,
    payload: dict[str, Any],
) -> dict[str, Any]:
    """Edita o publica un anuncio creado por la app en Google Classroom."""
    creds = get_google_credentials(docente)
    service = build("classroom", "v1", credentials=creds, cache_discovery=False)

    body: dict[str, Any] = {}
    masks: list[str] = []
    if "text" in payload:
        body["text"] = str(payload.get("text") or "").strip()
        masks.append("text")
    if "state" in payload and payload["state"] in ("DRAFT", "PUBLISHED"):
        body["state"] = payload["state"]
        masks.append("state")
    if not masks:
        raise ValueError("No se enviaron cambios para el anuncio.")

    return (
        service.courses()
        .announcements()
        .patch(
            courseId=classroom_course_id,
            id=announcement_id,
            updateMask=",".join(masks),
            body=body,
        )
        .execute(num_retries=2)
    )


def delete_classroom_announcement(
    docente,
    classroom_course_id: str,
    announcement_id: str,
) -> None:
    """Elimina un anuncio creado por la app en Google Classroom."""
    creds = get_google_credentials(docente)
    service = build("classroom", "v1", credentials=creds, cache_discovery=False)
    service.courses().announcements().delete(
        courseId=classroom_course_id, id=announcement_id
    ).execute(num_retries=2)


def get_drive_file_metadata(docente, file_id: str) -> dict[str, Any]:
    """Obtiene metadatos básicos de un archivo de Drive usando el scope drive.file."""
    creds = get_google_credentials(docente)
    service = build("drive", "v3", credentials=creds, cache_discovery=False)
    return (
        service.files()
        .get(fileId=file_id, fields="id,name,mimeType,webViewLink,iconLink")
        .execute()
    )
