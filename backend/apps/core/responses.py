"""Standardized API response envelope helpers."""

from typing import Any
from rest_framework import status
from rest_framework.response import Response


def success_response(
    data: Any = None,
    message: str = "Request successful.",
    status_code: int = status.HTTP_200_OK,
) -> Response:
    """Return a standardized success response envelope."""
    return Response(
        {
            "success": True,
            "message": message,
            "data": data,
        },
        status=status_code,
    )


def error_response(
    message: str = "Request failed.",
    errors: Any = None,
    status_code: int = status.HTTP_400_BAD_REQUEST,
) -> Response:
    """Return a standardized error response envelope."""
    payload: dict[str, Any] = {
        "success": False,
        "message": message,
    }
    if errors is not None:
        payload["errors"] = errors
    return Response(payload, status=status_code)
