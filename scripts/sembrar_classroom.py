"""Crea datos de PRUEBA en Classroom y Drive.

Junto a este archivo deben estar:
  client_desktop.json  (cliente OAuth de tipo "Aplicación de escritorio")
  correos.txt          (un correo por línea)
"""
import io
from pathlib import Path

from google_auth_oauthlib.flow import InstalledAppFlow
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from googleapiclient.http import MediaIoBaseUpload

AQUI = Path(__file__).parent
CURSO = "PRUEBA Cátedra"
TAREA = "Tarea de prueba 1"
CARPETA = "Cátedra - Pruebas"
DOC = "Plan de clase de prueba"
BASE = "https://www.googleapis.com/auth/"
SCOPES = [BASE + s for s in (
    "classroom.courses",
    "classroom.rosters",
    "classroom.profile.emails",
    "classroom.coursework.students",
    "drive.file",
)]


def curso_de_prueba(api):
    cursos, token = [], None
    while True:
        r = api.courses().list(teacherId="me", pageToken=token).execute()
        cursos += r.get("courses", [])
        token = r.get("nextPageToken")
        if not token:
            break
    curso = next((c for c in cursos
                  if c["name"] == CURSO and c["courseState"] in ("ACTIVE", "PROVISIONED")), None)
    if not curso:
        curso = api.courses().create(body={"name": CURSO, "ownerId": "me"}).execute()
        print("Curso creado")
    if curso["courseState"] == "PROVISIONED":
        try:
            curso = api.courses().patch(id=curso["id"], updateMask="courseState",
                                        body={"courseState": "ACTIVE"}).execute()
        except HttpError as e:
            raise SystemExit("Acepta el curso en classroom.google.com y vuelve a ejecutar.\n"
                             f"Detalle: {e.reason}")
    return curso


def invitar(api, curso_id, correos):
    for correo in correos:
        try:
            api.invitations().create(body={
                "courseId": curso_id, "userId": correo, "role": "STUDENT"}).execute()
            print("Invitado:", correo)
        except HttpError as e:
            if e.resp.status == 409:
                print("Ya invitado o inscrito:", correo)
            else:
                print("No se pudo invitar a", correo, "->", e.reason)


def tarea_borrador(api, curso_id):
    r = api.courses().courseWork().list(
        courseId=curso_id, courseWorkStates=["DRAFT", "PUBLISHED"]).execute()
    if any(t["title"] == TAREA for t in r.get("courseWork", [])):
        print("La tarea ya existe")
        return
    api.courses().courseWork().create(courseId=curso_id, body={
        "title": TAREA, "workType": "ASSIGNMENT",
        "maxPoints": 100, "state": "DRAFT"}).execute()
    print("Tarea creada como borrador")


def buscar(drive, nombre):
    r = drive.files().list(q=f"name = '{nombre}' and trashed = false",
                           fields="files(id, webViewLink)").execute()
    return next(iter(r.get("files", [])), None)


def documento_en_drive(drive):
    carpeta = buscar(drive, CARPETA) or drive.files().create(body={
        "name": CARPETA, "mimeType": "application/vnd.google-apps.folder"},
        fields="id").execute()
    doc = buscar(drive, DOC)
    if not doc:
        texto = "Plan de clase de prueba\n\nTema: límites y continuidad\n"
        media = MediaIoBaseUpload(io.BytesIO(texto.encode("utf-8")), mimetype="text/plain")
        doc = drive.files().create(body={
            "name": DOC, "parents": [carpeta["id"]],
            "mimeType": "application/vnd.google-apps.document"},
            media_body=media, fields="id, webViewLink").execute()
    print("Documento:", doc["webViewLink"])


def main():
    lineas = (AQUI / "correos.txt").read_text(encoding="utf-8-sig").splitlines()
    correos = [c.strip() for c in lineas if c.strip()]

    flow = InstalledAppFlow.from_client_secrets_file(AQUI / "client_desktop.json", SCOPES)
    creds = flow.run_local_server(port=0)
    api = build("classroom", "v1", credentials=creds)

    yo = api.userProfiles().get(userId="me").execute()
    print("Cuenta:", yo.get("emailAddress"))
    print(f"Se creará '{CURSO}' y se enviarán {len(correos)} invitaciones.")
    if input("Escribe SI para continuar: ").strip().upper() != "SI":
        return

    curso = curso_de_prueba(api)
    invitar(api, curso["id"], [c for c in correos if c != yo.get("emailAddress")])
    tarea_borrador(api, curso["id"])
    documento_en_drive(build("drive", "v3", credentials=creds))
    print("Curso:", curso.get("alternateLink"))


if __name__ == "__main__":
    main()
