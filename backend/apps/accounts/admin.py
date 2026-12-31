from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import Docente, GoogleCredential


@admin.register(Docente)
class DocenteAdmin(UserAdmin):
    list_display = ("username", "email", "first_name", "last_name", "is_staff", "is_active")
    fieldsets = UserAdmin.fieldsets + (
        ("Google / Institución", {"fields": ("google_sub", "avatar_url", "institucion")}),
    )


@admin.register(GoogleCredential)
class GoogleCredentialAdmin(admin.ModelAdmin):
    list_display = ("docente", "token_expiry", "updated_at")
    readonly_fields = ("access_token_encrypted", "refresh_token_encrypted", "updated_at")
