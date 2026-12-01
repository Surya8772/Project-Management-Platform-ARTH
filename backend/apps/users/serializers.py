"""Serializers for user registration, login, logout, and profile retrieval."""

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from apps.users.models import User


class UserSerializer(serializers.ModelSerializer):
    """Public-safe representation of a User (never exposes password hash)."""

    class Meta:
        model = User
        fields = ("id", "name", "email", "created_at", "updated_at")
        read_only_fields = fields


class RegisterSerializer(serializers.Serializer):
    """Validates registration input fields and password strength."""

    name = serializers.CharField(max_length=150, required=True, allow_blank=False)
    email = serializers.EmailField(max_length=255, required=True)
    password = serializers.CharField(write_only=True, required=True, allow_blank=False)

    def validate_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Name cannot be blank.")
        return cleaned

    def validate_email(self, value: str) -> str:
        return value.strip().lower()

    def validate_password(self, value: str) -> str:
        try:
            validate_password(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages))
        return value


class LoginSerializer(serializers.Serializer):
    """Validates email and password for authentication."""

    email = serializers.EmailField(required=True)
    password = serializers.CharField(write_only=True, required=True, allow_blank=False)

    def validate_email(self, value: str) -> str:
        return value.strip().lower()


class LogoutSerializer(serializers.Serializer):
    """Validates refresh token submitted for blacklisting on logout."""

    refresh = serializers.CharField(required=True, allow_blank=False)


class TokenRefreshInputSerializer(serializers.Serializer):
    """Validates refresh token submitted to mint a new access token."""

    refresh = serializers.CharField(required=True, allow_blank=False)
