"""Domain exceptions and centralized DRF exception handling."""

from typing import Any
from rest_framework import status
from rest_framework.exceptions import AuthenticationFailed, NotAuthenticated, ValidationError
from rest_framework.views import exception_handler
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError

from apps.authorization.authorization_errors import TaskCompletionPolicyError
from apps.core.responses import error_response


class ConflictError(Exception):
    """Raised when an operation conflicts with an existing resource (HTTP 409)."""

    def __init__(self, message: str = "Resource conflict.", errors: Any = None):
        super().__init__(message)
        self.message = message
        self.errors = errors


class UnauthorizedCredentialsError(Exception):
    """Raised when login credentials are invalid or user is inactive (HTTP 401)."""

    def __init__(self, message: str = "Invalid credentials."):
        super().__init__(message)
        self.message = message


def custom_exception_handler(exc: Exception, context: dict[str, Any]):
    """Centralized DRF exception handler returning the standard error envelope."""
    if isinstance(exc, ConflictError):
        return error_response(
            message=exc.message,
            errors=exc.errors,
            status_code=status.HTTP_409_CONFLICT,
        )

    if isinstance(exc, UnauthorizedCredentialsError):
        return error_response(
            message=exc.message,
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    if isinstance(exc, (NotAuthenticated, AuthenticationFailed, InvalidToken, TokenError)):
        return error_response(
            message="Authentication credentials were missing, invalid, or expired.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    if isinstance(exc, TaskCompletionPolicyError):
        return error_response(
            message=exc.message,
            errors=exc.errors,
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        )

    response = exception_handler(exc, context)
    if response is None:
        return None

    if isinstance(exc, ValidationError):
        return error_response(
            message="Validation failed.",
            errors=response.data,
            status_code=response.status_code,
        )

    detail = response.data.get("detail") if isinstance(response.data, dict) else None
    message = str(detail) if detail else "Request could not be processed."
    return error_response(
        message=message,
        errors=None if detail else response.data,
        status_code=response.status_code,
    )
