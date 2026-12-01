"""Query parameter validation and filtering for global task search."""

from typing import Any
from django.db.models import Q, QuerySet
from rest_framework.exceptions import ValidationError

from apps.tasks.models import TaskPriority, TaskStatus


def validate_and_apply_task_filters(
    queryset: QuerySet,
    query_params: dict[str, Any],
) -> QuerySet:
    """Validate status, priority, project_id, and search filters and apply them."""
    errors: dict[str, list[str]] = {}

    status_val = query_params.get("status")
    if status_val not in (None, ""):
        if status_val not in TaskStatus.values:
            errors["status"] = [
                f"Invalid status '{status_val}'. Allowed values: {', '.join(TaskStatus.values)}."
            ]
        else:
            queryset = queryset.filter(status=status_val)

    priority_val = query_params.get("priority")
    if priority_val not in (None, ""):
        if priority_val not in TaskPriority.values:
            errors["priority"] = [
                f"Invalid priority '{priority_val}'. Allowed values: {', '.join(TaskPriority.values)}."
            ]
        else:
            queryset = queryset.filter(priority=priority_val)

    project_id_raw = query_params.get("project_id")
    if project_id_raw not in (None, ""):
        try:
            project_id = int(project_id_raw)
            if project_id < 1:
                errors["project_id"] = ["project_id must be a positive integer."]
            else:
                queryset = queryset.filter(project_id=project_id)
        except (TypeError, ValueError):
            errors["project_id"] = ["project_id must be a valid integer."]

    if errors:
        raise ValidationError(errors)

    search_val = (query_params.get("search") or "").strip()
    if search_val:
        queryset = queryset.filter(
            Q(title__icontains=search_val) | Q(description__icontains=search_val)
        )

    return queryset
