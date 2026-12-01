"""Service layer for Task CRUD, completion validation, and scoped global search."""

from copy import copy
from typing import Any
from django.db import transaction
from rest_framework.exceptions import NotFound, ValidationError

from apps.authorization.policy_engine import PolicyAction, authorize
from apps.core.pagination import paginate_queryset, parse_pagination_params
from apps.projects.models import Project, ProjectMember
from apps.projects.services import _get_visible_project_or_404
from apps.tasks.filters import validate_and_apply_task_filters
from apps.tasks.models import Task, TaskStatus
from apps.users.models import User


def _resolve_project_assignee(project: Project, assignee_id: int | None) -> User | None:
    """Validate that an assignee (if specified) is an active member of the project."""
    if assignee_id is None:
        return None
    membership = (
        ProjectMember.objects.select_related("user")
        .filter(project=project, user_id=assignee_id, user__is_active=True)
        .first()
    )
    if membership is None:
        raise ValidationError(
            {"assignee_id": ["Assignee must be a member of this task's project."]}
        )
    return membership.user


def _get_visible_task_or_404(user: User, task_id: int) -> Task:
    """
    Fetch a task and verify the user is a member of its project.

    Returns 404 for non-members to avoid leaking existence of hidden tasks.
    """
    task = (
        Task.objects.select_related("project", "project__owner", "created_by", "assignee")
        .filter(pk=task_id)
        .first()
    )
    if task is None:
        raise NotFound("Task not found.")
    if not authorize(user, PolicyAction.PROJECT_VIEW, task.project, enforce=False):
        raise NotFound("Task not found.")
    return task


@transaction.atomic
def create_task(
    *,
    user: User,
    project_id: int,
    title: str,
    description: str = "",
    priority: str = "Medium",
    assignee_id: int | None = None,
    due_date=None,
) -> Task:
    """Create a task in a project after PBAC task:create and assignee membership checks."""
    project = _get_visible_project_or_404(user, project_id)
    authorize(user, PolicyAction.TASK_CREATE, project)

    assignee = _resolve_project_assignee(project, assignee_id)
    task = Task.objects.create(
        project=project,
        title=title.strip(),
        description=(description or "").strip(),
        created_by=user,
        assignee=assignee,
        priority=priority,
        status=TaskStatus.TODO,
        due_date=due_date,
    )
    return Task.objects.select_related(
        "project", "project__owner", "created_by", "assignee"
    ).get(pk=task.pk)


def list_project_tasks(*, user: User, project_id: int):
    """List all tasks belonging to a project after PBAC visibility check."""
    project = _get_visible_project_or_404(user, project_id)
    return (
        Task.objects.filter(project=project)
        .select_related("project", "project__owner", "created_by", "assignee")
        .order_by("-created_at")
    )


def retrieve_task(*, user: User, task_id: int) -> Task:
    """Retrieve a single task after PBAC project membership check."""
    return _get_visible_task_or_404(user, task_id)


@transaction.atomic
def update_task(
    *,
    user: User,
    task_id: int,
    data: dict[str, Any],
    partial: bool = False,
) -> Task:
    """
    Update a task (PUT/PATCH) after PBAC task:update check.

    Enforces assignee membership and PBAC task:complete when transitioning
    to (or saving with) status == Completed.
    """
    task = _get_visible_task_or_404(user, task_id)
    authorize(user, PolicyAction.TASK_UPDATE, task)

    if not partial:
        if "title" not in data or not (data.get("title") or "").strip():
            raise ValidationError({"title": ["Task title is required."]})

    if "title" in data:
        new_title = (data["title"] or "").strip()
        if not new_title and data.get("status", task.status) != TaskStatus.COMPLETED:
            raise ValidationError({"title": ["Task title cannot be blank."]})
    else:
        new_title = task.title

    new_description = data["description"] if "description" in data else task.description
    new_priority = data["priority"] if "priority" in data else task.priority
    new_status = data["status"] if "status" in data else task.status
    new_due_date = data["due_date"] if "due_date" in data else task.due_date

    if "assignee_id" in data:
        new_assignee = _resolve_project_assignee(task.project, data["assignee_id"])
    else:
        new_assignee = task.assignee

    # Evaluate PBAC task:complete before committing when target status is Completed
    if new_status == TaskStatus.COMPLETED:
        candidate = copy(task)
        candidate.title = new_title
        candidate.description = new_description
        candidate.assignee = new_assignee
        candidate.assignee_id = new_assignee.pk if new_assignee else None
        candidate.status = new_status
        authorize(user, PolicyAction.TASK_COMPLETE, candidate)

    task.title = new_title
    task.description = new_description
    task.priority = new_priority
    task.status = new_status
    task.assignee = new_assignee
    task.due_date = new_due_date
    task.save()

    return Task.objects.select_related(
        "project", "project__owner", "created_by", "assignee"
    ).get(pk=task.pk)


@transaction.atomic
def delete_task(*, user: User, task_id: int) -> None:
    """Delete a task after PBAC task:delete check (Todo status + project owner)."""
    task = _get_visible_task_or_404(user, task_id)
    authorize(user, PolicyAction.TASK_DELETE, task)
    task.delete()


def search_user_tasks(*, user: User, query_params: dict[str, Any]) -> dict[str, Any]:
    """
    Search and filter tasks across projects where the user is a member.

    Strictly scoped to the authenticated user's project memberships.
    """
    page, limit = parse_pagination_params(
        query_params.get("page"),
        query_params.get("limit"),
    )

    base_qs = (
        Task.objects.filter(project__memberships__user=user)
        .select_related("project", "project__owner", "created_by", "assignee")
        .distinct()
        .order_by("-created_at")
    )
    filtered_qs = validate_and_apply_task_filters(base_qs, query_params)
    return paginate_queryset(filtered_qs, page=page, limit=limit)
