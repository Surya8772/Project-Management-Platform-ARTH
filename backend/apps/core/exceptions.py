"""Domain exceptions, centralized DRF exception handler, and JSON error handlers."""

import logging
from typing import Any
from django.core.exceptions import ObjectDoesNotExist
from django.db import DatabaseError, IntegrityError
from django.http import Http404, JsonResponse
from rest_framework import status
from rest_framework.exceptions import (
    AuthenticationFailed,
    MethodNotAllowed,
    NotAuthenticated,
    NotFound,
    PermissionDenied,
    ValidationError,
)
from rest_framework.views import exception_handler
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError

from apps.authorization.authorization_errors import (
    AuthorizationDeniedError,
    TaskCompletionPolicyError,
)
from apps.core.responses import error_response

logger = logging.getLogger("arth.exceptions")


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


def _request_log_context(context: dict[str, Any], status_code: int, exc: Exception) -> dict[str, Any]:
    request = context.get("request")
    user = getattr(request, "user", None)
    user_id = getattr(user, "id", None) if getattr(user, "is_authenticated", False) else None
    return {
        "method": getattr(request, "method", None),
        "path": getattr(request, "path", None),
        "status_code": status_code,
        "user_id": user_id,
        "exception_type": type(exc).__name__,
    }


def custom_exception_handler(exc: Exception, context: dict[str, Any]):
    """
    Centralized DRF exception handler returning the standard error envelope.

    Covers 400, 401, 403, 404, 405, 409, 422, DB errors, and unexpected 500 errors.
    Never exposes stack traces, SQL, or internal error details to clients.
    """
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

    if isinstance(exc, (AuthorizationDeniedError, PermissionDenied)):
        return error_response(
            message=str(getattr(exc, "detail", None) or "You do not have permission to perform this action."),
            status_code=status.HTTP_403_FORBIDDEN,
        )

    if isinstance(exc, TaskCompletionPolicyError):
        return error_response(
            message=exc.message,
            errors=exc.errors,
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        )

    if isinstance(exc, (NotFound, Http404, ObjectDoesNotExist)):
        detail = getattr(exc, "detail", None)
        message = str(detail) if detail else "Resource not found."
        return error_response(
            message=message,
            status_code=status.HTTP_404_NOT_FOUND,
        )

    if isinstance(exc, IntegrityError):
        logger.warning(
            "Database integrity conflict",
            extra=_request_log_context(context, status.HTTP_409_CONFLICT, exc),
        )
        return error_response(
            message="Operation conflicted with existing data constraints.",
            status_code=status.HTTP_409_CONFLICT,
        )

    if isinstance(exc, DatabaseError):
        logger.exception(
            "Database error encountered",
            extra=_request_log_context(context, status.HTTP_500_INTERNAL_SERVER_ERROR, exc),
        )
        return error_response(
            message="A database error occurred. Please try again later.",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    response = exception_handler(exc, context)
    if response is None:
        logger.exception(
            "Unhandled server exception",
            extra=_request_log_context(context, status.HTTP_500_INTERNAL_SERVER_ERROR, exc),
        )
        return error_response(
            message="An unexpected internal error occurred.",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    if isinstance(exc, ValidationError):
        return error_response(
            message="Validation failed.",
            errors=response.data,
            status_code=response.status_code,
        )

    if isinstance(exc, MethodNotAllowed):
        return error_response(
            message=str(response.data.get("detail", "Method not allowed.")),
            status_code=status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    detail = response.data.get("detail") if isinstance(response.data, dict) else None
    message = str(detail) if detail else "Request could not be processed."
    return error_response(
        message=message,
        errors=None if detail else response.data,
        status_code=response.status_code,
    )


def json_404_handler(request, exception=None):
    """Return standard JSON envelope when no URL pattern matches."""
    return JsonResponse(
        {
            "success": False,
            "message": "Endpoint not found.",
        },
        status=status.HTTP_404_NOT_FOUND,
    )


def json_500_handler(request):
    """Return standard JSON envelope for unhandled server errors."""
    return JsonResponse(
        {
            "success": False,
            "message": "An unexpected internal error occurred.",
        },
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )


def api_not_found_view(request, *args, **kwargs):
    """Catch-all JSON 404 for unmatched /api/* routes regardless of DEBUG mode."""
    return json_404_handler(request)
