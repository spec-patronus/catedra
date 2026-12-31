import base64
import hashlib
import os
import secrets
from urllib.parse import urlencode

# Google devuelve scopes previamente concedidos cuando include_granted_scopes="true"
os.environ.setdefault("OAUTHLIB_RELAX_TOKEN_SCOPE", "1")

from django.conf import settings
from django.contrib.auth import login, logout
from django.http import HttpResponseRedirect
from django.middleware.csrf import get_token
from django.utils import timezone
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from google_auth_oauthlib.flow import Flow
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Docente, GoogleCredential
from .serializers import DocenteSerializer

SESSION_STATE_KEY = "google_oauth_state"
SESSION_VERIFIER_KEY = "google_oauth_code_verifier"


def generate_code_verifier(length: int = 64) -> str:
    """Genera un code_verifier RFC 7636 para PKCE."""
    return secrets.token_urlsafe(length)[:128]


def generate_code_challenge(verifier: str) -> str:
    """Genera un code_challenge S256 a partir de code_verifier."""
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    return base64.urlsafe_b64encode(digest).rstrip(b"=").decode("ascii")


def _build_google_flow(state: str | None = None) -> Flow:
    client_config = {
        "web": {
            "client_id": settings.GOOGLE_CLIENT_ID,
            "client_secret": settings.GOOGLE_CLIENT_SECRET,
            "auth_uri": "https://accounts.google.com/o/oauth2/auth",
            "token_uri": "https://oauth2.googleapis.com/token",
            "redirect_uris": [settings.GOOGLE_REDIRECT_URI],
        }
    }
    flow = Flow.from_client_config(
        client_config=client_config,
        scopes=settings.GOOGLE_OAUTH_SCOPES,
        state=state,
    )
    flow.redirect_uri = settings.GOOGLE_REDIRECT_URI
    return flow


class CsrfCookieView(APIView):
    """Emite la cookie csrftoken para que Angular envíe X-CSRFToken en mutaciones."""

    permission_classes = [AllowAny]

    def get(self, request):
        token = get_token(request)
        return Response({"csrfToken": token})


class MeView(APIView):
    """Devuelve el perfil del docente autenticado en sesión."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(DocenteSerializer(request.user).data)


class LogoutView(APIView):
    """Cierra la sesión por cookie del docente."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        logout(request)
        return Response({"detail": "Sesión cerrada correctamente."})


class GoogleLoginView(APIView):
    """Inicia el flujo OAuth 2.0 con Google usando PKCE (S256)."""

    permission_classes = [AllowAny]

    def get(self, request):
        if not settings.GOOGLE_CLIENT_ID or not settings.GOOGLE_CLIENT_SECRET:
            return Response(
                {
                    "detail": "Faltan GOOGLE_CLIENT_ID o GOOGLE_CLIENT_SECRET en el archivo .env."
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        state = secrets.token_urlsafe(32)
        code_verifier = generate_code_verifier()
        code_challenge = generate_code_challenge(code_verifier)

        request.session[SESSION_STATE_KEY] = state
        request.session[SESSION_VERIFIER_KEY] = code_verifier

        flow = _build_google_flow(state=state)
        auth_url, _ = flow.authorization_url(
            access_type="offline",
            include_granted_scopes="true",
            prompt="consent",
            code_challenge=code_challenge,
            code_challenge_method="S256",
        )

        if request.query_params.get("format") == "json":
            return Response({"authorizationUrl": auth_url})
        return HttpResponseRedirect(auth_url)


class GoogleCallbackView(APIView):
    """Valida state + PKCE, verifica id_token, cifra tokens y abre sesión por cookie."""

    permission_classes = [AllowAny]

    def get(self, request):
        error = request.query_params.get("error")
        if error:
            query = urlencode({"authError": error})
            return HttpResponseRedirect(f"{settings.FRONTEND_URL}/?{query}")

        returned_state = request.query_params.get("state", "")
        expected_state = request.session.pop(SESSION_STATE_KEY, "")
        code_verifier = request.session.pop(SESSION_VERIFIER_KEY, "")
        code = request.query_params.get("code", "")

        if not expected_state or not secrets.compare_digest(returned_state, expected_state):
            return Response(
                {"detail": "Estado OAuth inválido o expirado."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not code or not code_verifier:
            return Response(
                {"detail": "Faltan parámetros code o code_verifier para completar PKCE."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        flow = _build_google_flow(state=expected_state)
        flow.fetch_token(code=code, code_verifier=code_verifier)
        creds = flow.credentials

        idinfo = id_token.verify_oauth2_token(
            creds.id_token,
            google_requests.Request(),
            settings.GOOGLE_CLIENT_ID,
        )

        google_sub = idinfo.get("sub", "")
        email = idinfo.get("email", "").lower().strip()
        if not google_sub or not email:
            return Response(
                {"detail": "Google no devolvió identificador o correo válido."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        first_name = idinfo.get("given_name", "")
        last_name = idinfo.get("family_name", "")
        avatar_url = idinfo.get("picture", "")

        docente = (
            Docente.objects.filter(google_sub=google_sub).first()
            or Docente.objects.filter(email=email).first()
        )
        if docente is None:
            username_base = email.split("@")[0][:120] or f"docente_{google_sub[:8]}"
            username = username_base
            suffix = 1
            while Docente.objects.filter(username=username).exists():
                suffix += 1
                username = f"{username_base}_{suffix}"
            docente = Docente.objects.create(
                username=username,
                email=email,
                google_sub=google_sub,
                first_name=first_name,
                last_name=last_name,
                avatar_url=avatar_url,
            )
        else:
            docente.google_sub = google_sub
            docente.email = email
            if first_name:
                docente.first_name = first_name
            if last_name:
                docente.last_name = last_name
            if avatar_url:
                docente.avatar_url = avatar_url
            docente.save()

        gc, _ = GoogleCredential.objects.get_or_create(docente=docente)
        gc.set_tokens(
            access_token=creds.token or "",
            refresh_token=creds.refresh_token or None,
        )
        gc.token_expiry = (
            timezone.make_aware(creds.expiry)
            if creds.expiry and timezone.is_naive(creds.expiry)
            else creds.expiry
        )
        gc.scopes = list(creds.scopes or settings.GOOGLE_OAUTH_SCOPES)
        gc.save()

        login(request, docente)
        return HttpResponseRedirect(f"{settings.FRONTEND_URL}/inicio")
