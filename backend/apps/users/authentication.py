"""Reusable DRF JWT authentication class and token claim helpers."""

from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken
from rest_framework_simplejwt.tokens import RefreshToken


class ProjectAccessRefreshToken(RefreshToken):
    """RefreshToken issuing minimal, non-sensitive JWT claims (user_id, sub, exp, iat)."""

    @classmethod
    def for_user(cls, user):
        token = super().for_user(user)
        token["sub"] = str(user.pk)
        return token


def create_tokens_for_user(user) -> dict[str, str]:
    """Generate short-lived access and refresh tokens for an authenticated user."""
    refresh = ProjectAccessRefreshToken.for_user(user)
    access = refresh.access_token
    access["sub"] = str(user.pk)
    return {
        "access": str(access),
        "refresh": str(refresh),
    }


class BearerJWTAuthentication(JWTAuthentication):
    """Reusable DRF authentication class enforcing valid JWT subject and active user."""

    def get_validated_token(self, raw_token: bytes):
        validated_token = super().get_validated_token(raw_token)
        if not validated_token.get("user_id") or not validated_token.get("sub"):
            raise InvalidToken("Token is missing required subject claims.")
        return validated_token

    def get_user(self, validated_token):
        user = super().get_user(validated_token)
        if str(user.pk) != str(validated_token.get("sub")):
            raise InvalidToken("Token subject does not match user.")
        return user
