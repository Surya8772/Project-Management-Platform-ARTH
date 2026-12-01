"""Pagination helpers with strict query parameter validation."""

import math
from typing import Any
from django.db.models import QuerySet
from rest_framework.exceptions import ValidationError


DEFAULT_PAGE = 1
DEFAULT_PAGE_SIZE = 10
MAX_PAGE_SIZE = 100


def parse_pagination_params(
    raw_page: Any,
    raw_limit: Any,
    *,
    default_limit: int = DEFAULT_PAGE_SIZE,
    max_limit: int = MAX_PAGE_SIZE,
) -> tuple[int, int]:
    """Validate and parse page and limit query parameters."""
    errors: dict[str, list[str]] = {}

    if raw_page in (None, ""):
        page = DEFAULT_PAGE
    else:
        try:
            page = int(raw_page)
            if page < 1:
                errors["page"] = ["Page must be a positive integer (>= 1)."]
        except (TypeError, ValueError):
            errors["page"] = ["Page must be a valid integer."]
            page = DEFAULT_PAGE

    if raw_limit in (None, ""):
        limit = default_limit
    else:
        try:
            limit = int(raw_limit)
            if limit < 1 or limit > max_limit:
                errors["limit"] = [f"Limit must be between 1 and {max_limit}."]
        except (TypeError, ValueError):
            errors["limit"] = ["Limit must be a valid integer."]
            limit = default_limit

    if errors:
        raise ValidationError(errors)

    return page, limit


def paginate_queryset(queryset: QuerySet, *, page: int, limit: int) -> dict[str, Any]:
    """Slice a Django QuerySet and return pagination metadata."""
    total_records = queryset.count()
    total_pages = math.ceil(total_records / limit) if total_records > 0 else 0
    offset = (page - 1) * limit
    items = list(queryset[offset : offset + limit])
    return {
        "items": items,
        "current_page": page,
        "page_size": limit,
        "total_records": total_records,
        "total_pages": total_pages,
    }
