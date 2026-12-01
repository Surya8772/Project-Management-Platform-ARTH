"""PBAC decision types and authorization exception classes."""

from typing import Any
from rest_framework import status
from rest_framework.exceptions import APIException, PermissionDenied


class AuthorizationDeniedError(PermissionDenied):
    """Raised when a PBAC policy denies access (HTTP 403)."""

    status_code = status.HTTP_403_FORBIDDEN
    default_detail = "You do not have permission to perform this action."
    default_code = "authorization_denied"


class TaskCompletionPolicyError(APIException):
    """Raised when task completion policy preconditions are not met (HTTP 422)."""

    status_code = status.HTTP_422_UNPROCESSABLE_ENTITY
    default_detail = (
        "Task cannot be marked Completed unless it has an assignee, "
        "a non-empty title, and a non-empty description."
    )
    default_code = "task_completion_policy_violation"

    def __init__(self, detail: str | None = None, errors: dict[str, Any] | None = None):
        super().__init__(detail=detail or self.default_detail)
        self.message = str(detail or self.default_detail)
        self.errors = errors or {"status": [self.message]}


class UnknownPolicyActionError(RuntimeError):
    """Raised internally if an unregistered PBAC action is queried (fail closed)."""
