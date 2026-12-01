"""Business logic services for authentication and user registration."""

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from apps.core.exceptions import ConflictError, UnauthorizedCredentialsError
from apps.users.authentication import create_tokens_for_user
from apps.users.models import User


@transaction.atomic
def register_user(*, name: str, email: str, password: str) -> User:
    """Create a new user with Argon2 password hashing, enforcing email uniqueness."""
    normalized_email = email.strip().lower()

    if User.objects.filter(email=normalized_email).exists():
        raise ConflictError(
            message="An account with this email already exists.",
            errors={"email": ["An account with this email already exists."]},
        )

    temp_user = User(name=name.strip(), email=normalized_email)
    try:
        validate_password(password, user=temp_user)
    except DjangoValidationError as exc:
        raise ValidationError({"password": list(exc.messages)})

    try:
        return User.objects.create_user(
            email=normalized_email,
            name=name.strip(),
            password=password,
        )
    except IntegrityError as exc:
        raise ConflictError(
            message="An account with this email already exists.",
            errors={"email": ["An account with this email already exists."]},
        ) from exc


def authenticate_user(*, email: str, password: str) -> dict:
    """Verify user credentials and issue short-lived JWT access + refresh tokens."""
    normalized_email = email.strip().lower()
    user = User.objects.filter(email=normalized_email).first()

    if user is None or not user.check_password(password):
        raise UnauthorizedCredentialsError("Invalid email or password.")

    if not user.is_active:
        raise UnauthorizedCredentialsError("User account is disabled.")

    user.last_login = timezone.now()
    user.save(update_fields=["last_login"])

    tokens = create_tokens_for_user(user)
    return {
        "access": tokens["access"],
        "refresh": tokens["refresh"],
        "user": user,
    }


def refresh_access_token(*, refresh_token: str) -> dict[str, str]:
    """Validate refresh token (including blacklist) and issue a new access token."""
    serializer = TokenRefreshSerializer(data={"refresh": refresh_token})
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data


def logout_user(*, refresh_token: str) -> None:
    """Blacklist the supplied refresh token on the server."""
    try:
        token = RefreshToken(refresh_token)
        token.blacklist()
    except TokenError as exc:
        raise ValidationError({"refresh": ["Invalid, expired, or already blacklisted refresh token."]}) from exc
