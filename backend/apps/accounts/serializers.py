from rest_framework import serializers

from .models import Docente


class DocenteSerializer(serializers.ModelSerializer):
    """Serialización en camelCase para el frontend Angular."""

    firstName = serializers.CharField(source="first_name")
    lastName = serializers.CharField(source="last_name")
    avatarUrl = serializers.URLField(source="avatar_url", allow_blank=True)
    hasGoogleLinked = serializers.SerializerMethodField()

    class Meta:
        model = Docente
        fields = [
            "id",
            "username",
            "email",
            "firstName",
            "lastName",
            "avatarUrl",
            "institucion",
            "hasGoogleLinked",
        ]

    def get_hasGoogleLinked(self, obj: Docente) -> bool:
        return bool(obj.google_sub) and hasattr(obj, "google_credential")
