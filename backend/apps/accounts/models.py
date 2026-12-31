from django.contrib.auth.models import AbstractUser
from django.db import models

from .crypto import decrypt_token, encrypt_token


class Docente(AbstractUser):
    """Usuario personalizado desde la primera migración."""

    email = models.EmailField("correo electrónico", unique=True)
    google_sub = models.CharField(
        "Google subject ID",
        max_length=255,
        unique=True,
        null=True,
        blank=True,
    )
    avatar_url = models.URLField("foto de perfil", blank=True, default="")
    institucion = models.CharField("institución", max_length=150, blank=True, default="ULSA León")

    class Meta:
        verbose_name = "Docente"
        verbose_name_plural = "Docentes"

    def __str__(self) -> str:
        full = self.get_full_name().strip()
        return full or self.email or self.username


class GoogleCredential(models.Model):
    """Almacena tokens OAuth de Google cifrados en la base de datos."""

    docente = models.OneToOneField(
        Docente,
        on_delete=models.CASCADE,
        related_name="google_credential",
    )
    access_token_encrypted = models.TextField(blank=True, default="")
    refresh_token_encrypted = models.TextField(blank=True, default="")
    token_expiry = models.DateTimeField(null=True, blank=True)
    scopes = models.JSONField(default=list, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Credencial de Google"
        verbose_name_plural = "Credenciales de Google"

    def set_tokens(self, access_token: str, refresh_token: str | None = None) -> None:
        self.access_token_encrypted = encrypt_token(access_token)
        if refresh_token:
            self.refresh_token_encrypted = encrypt_token(refresh_token)

    def get_access_token(self) -> str:
        return decrypt_token(self.access_token_encrypted)

    def get_refresh_token(self) -> str:
        return decrypt_token(self.refresh_token_encrypted)
