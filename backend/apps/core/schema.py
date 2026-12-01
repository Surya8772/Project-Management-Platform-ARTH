"""drf-spectacular OpenAPI schema extensions and reusable envelope schema helpers."""

from drf_spectacular.extensions import OpenApiAuthenticationExtension
from drf_spectacular.utils import inline_serializer
from rest_framework import serializers


class BearerJWTAuthenticationScheme(OpenApiAuthenticationExtension):
    """Registers BearerJWTAuthentication in OpenAPI as HTTP Bearer JWT."""

    target_class = "apps.users.authentication.BearerJWTAuthentication"
    name = "bearerAuth"

    def get_security_definition(self, auto_schema):
        return {
            "type": "http",
            "scheme": "bearer",
            "bearerFormat": "JWT",
        }


class ErrorEnvelopeSerializer(serializers.Serializer):
    """Standard error response envelope schema for OpenAPI docs."""

    success = serializers.BooleanField(default=False)
    message = serializers.CharField()
    errors = serializers.JSONField(required=False)


def envelope_serializer(name: str, data_field):
    """Build an inline OpenAPI serializer wrapping a data field in the standard envelope."""
    return inline_serializer(
        name=name,
        fields={
            "success": serializers.BooleanField(default=True),
            "message": serializers.CharField(),
            "data": data_field,
        },
    )
