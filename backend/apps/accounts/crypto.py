import base64
import hashlib
from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured


def _get_fernet() -> Fernet:
    raw_key = getattr(settings, "TOKEN_ENCRYPTION_KEY", "") or ""
    if raw_key:
        return Fernet(raw_key.encode("utf-8"))

    if not settings.DEBUG:
        raise ImproperlyConfigured(
            "TOKEN_ENCRYPTION_KEY es obligatoria cuando DJANGO_DEBUG=False."
        )

    # En desarrollo, derivar una clave Fernet estable desde SECRET_KEY
    digest = hashlib.sha256(settings.SECRET_KEY.encode("utf-8")).digest()
    dev_key = base64.urlsafe_b64encode(digest)
    return Fernet(dev_key)


def encrypt_token(plain: str) -> str:
    """Cifra un token OAuth en texto plano usando Fernet."""
    if not plain:
        return ""
    return _get_fernet().encrypt(plain.encode("utf-8")).decode("utf-8")


def decrypt_token(cipher: str) -> str:
    """Descifra un token OAuth almacenado en BD."""
    if not cipher:
        return ""
    try:
        return _get_fernet().decrypt(cipher.encode("utf-8")).decode("utf-8")
    except InvalidToken as exc:
        raise ValueError("No se pudo descifrar el token OAuth (clave inválida o dato corrupto).") from exc
