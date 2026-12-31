from unittest.mock import MagicMock, patch
from urllib.parse import parse_qs, urlparse

import pytest
from cryptography.fernet import Fernet
from django.test import override_settings
from django.urls import reverse

from apps.accounts.crypto import decrypt_token, encrypt_token
from apps.accounts.models import Docente, GoogleCredential
from apps.accounts.views import (
    SESSION_STATE_KEY,
    SESSION_VERIFIER_KEY,
    generate_code_challenge,
)


@pytest.mark.django_db
def test_crypto_encrypt_decrypt_roundtrip():
    key = Fernet.generate_key().decode()
    with override_settings(TOKEN_ENCRYPTION_KEY=key):
        cipher = encrypt_token("ya29.secret-access-token")
        assert cipher != "ya29.secret-access-token"
        assert decrypt_token(cipher) == "ya29.secret-access-token"


@pytest.mark.django_db
def test_google_credential_stores_encrypted_tokens():
    key = Fernet.generate_key().decode()
    with override_settings(TOKEN_ENCRYPTION_KEY=key):
        docente = Docente.objects.create_user(
            username="doc1",
            email="doc1@ejemplo.edu",
            password="test-password-123",
        )
        gc = GoogleCredential.objects.create(docente=docente)
        gc.set_tokens("access-123", "refresh-456")
        gc.save()

        gc.refresh_from_db()
        assert "access-123" not in gc.access_token_encrypted
        assert "refresh-456" not in gc.refresh_token_encrypted
        assert gc.get_access_token() == "access-123"
        assert gc.get_refresh_token() == "refresh-456"


@pytest.mark.django_db
def test_csrf_and_me_unauthenticated(client):
    csrf_resp = client.get(reverse("accounts:csrf"))
    assert csrf_resp.status_code == 200
    assert "csrfToken" in csrf_resp.json()
    assert "csrftoken" in csrf_resp.cookies

    me_resp = client.get(reverse("accounts:me"))
    assert me_resp.status_code == 403


@pytest.mark.django_db
@override_settings(
    GOOGLE_CLIENT_ID="test-client-id",
    GOOGLE_CLIENT_SECRET="test-client-secret",
    GOOGLE_REDIRECT_URI="http://localhost:4200/api/auth/google/callback/",
)
def test_google_login_sets_pkce_and_state_in_session(client):
    resp = client.get(reverse("accounts:google-login") + "?format=json")
    assert resp.status_code == 200
    auth_url = resp.json()["authorizationUrl"]
    parsed = parse_qs(urlparse(auth_url).query)

    state = client.session[SESSION_STATE_KEY]
    verifier = client.session[SESSION_VERIFIER_KEY]
    assert parsed["state"][0] == state
    assert parsed["code_challenge_method"][0] == "S256"
    assert parsed["code_challenge"][0] == generate_code_challenge(verifier)


@pytest.mark.django_db
@override_settings(
    GOOGLE_CLIENT_ID="test-client-id",
    GOOGLE_CLIENT_SECRET="test-client-secret",
    GOOGLE_REDIRECT_URI="http://localhost:4200/api/auth/google/callback/",
    FRONTEND_URL="http://localhost:4200",
    TOKEN_ENCRYPTION_KEY=Fernet.generate_key().decode(),
)
def test_google_callback_creates_docente_encrypts_tokens_and_logs_in(client):
    session = client.session
    session[SESSION_STATE_KEY] = "state-xyz"
    session[SESSION_VERIFIER_KEY] = "verifier-abc"
    session.save()

    fake_creds = MagicMock()
    fake_creds.id_token = "fake-id-token"
    fake_creds.token = "google-access-token"
    fake_creds.refresh_token = "google-refresh-token"
    fake_creds.expiry = None
    fake_creds.scopes = ["openid", "email", "profile"]

    fake_flow = MagicMock()
    fake_flow.credentials = fake_creds

    fake_idinfo = {
        "sub": "sub-123456",
        "email": "profe.ficticio@ejemplo.edu",
        "given_name": "Elena",
        "family_name": "Vargas",
        "picture": "https://example.com/avatar.png",
    }

    with (
        patch("apps.accounts.views._build_google_flow", return_value=fake_flow),
        patch("apps.accounts.views.id_token.verify_oauth2_token", return_value=fake_idinfo),
    ):
        resp = client.get(
            reverse("accounts:google-callback"),
            {"state": "state-xyz", "code": "auth-code-1"},
        )

    assert resp.status_code == 302
    assert resp["Location"] == "http://localhost:4200/inicio"
    fake_flow.fetch_token.assert_called_once_with(code="auth-code-1", code_verifier="verifier-abc")

    docente = Docente.objects.get(email="profe.ficticio@ejemplo.edu")
    assert docente.google_sub == "sub-123456"
    gc = GoogleCredential.objects.get(docente=docente)
    assert "google-access-token" not in gc.access_token_encrypted
    assert gc.get_access_token() == "google-access-token"
    assert gc.get_refresh_token() == "google-refresh-token"

    me_resp = client.get(reverse("accounts:me"))
    assert me_resp.status_code == 200
    body = me_resp.json()
    assert body["email"] == "profe.ficticio@ejemplo.edu"
    assert body["firstName"] == "Elena"
    assert body["hasGoogleLinked"] is True


def test_oauthlib_allows_expanded_google_scopes():
    """Verifica que el callback no falle con Warning cuando Google devuelve scopes adicionales."""
    import json
    import os
    from oauthlib.oauth2.rfc6749.parameters import parse_token_response

    # Asegura que el módulo views ya fijó OAUTHLIB_RELAX_TOKEN_SCOPE=1
    import apps.accounts.views  # noqa: F401

    assert os.environ.get("OAUTHLIB_RELAX_TOKEN_SCOPE") == "1"

    body = json.dumps(
        {
            "access_token": "fake-token",
            "token_type": "Bearer",
            "expires_in": 3600,
            "scope": (
                "openid "
                "https://www.googleapis.com/auth/userinfo.email "
                "https://www.googleapis.com/auth/userinfo.profile "
                "https://www.googleapis.com/auth/classroom.courses "
                "https://www.googleapis.com/auth/drive.file"
            ),
        }
    )
    requested_scope = [
        "openid",
        "https://www.googleapis.com/auth/userinfo.email",
        "https://www.googleapis.com/auth/userinfo.profile",
    ]
    # Con OAUTHLIB_RELAX_TOKEN_SCOPE=1 no debe lanzar Warning aunque cambien los scopes
    token = parse_token_response(body, scope=requested_scope)
    assert "https://www.googleapis.com/auth/classroom.courses" in token["scope"]
    assert "https://www.googleapis.com/auth/drive.file" in token["scope"]
