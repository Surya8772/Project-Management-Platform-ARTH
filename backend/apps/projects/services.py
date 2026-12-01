"""Service layer for Project and ProjectMember operations with centralized PBAC."""

from django.db import IntegrityError, transaction
from django.db.models import Count, Q
from rest_framework.exceptions import NotFound, ValidationError

from apps.authorization.policy_engine import PolicyAction, authorize
from apps.core.exceptions import ConflictError
from apps.projects.models import Project, ProjectMember
from apps.tasks.models import Task, TaskStatus
from apps.users.models import User


def _get_project_or_404(project_id: int) -> Project:
    """Fetch a project with its owner or raise 404."""
    project = Project.objects.select_related("owner").filter(pk=project_id).first()
    if project is None:
        raise NotFound("Project not found.")
    return project


def _get_visible_project_or_404(user: User, project_id: int) -> Project:
    """
    Fetch a project and enforce PBAC project:view visibility.

    Non-members receive 404 to avoid leaking existence of non-accessible projects.
    """
    project = _get_project_or_404(project_id)
    if not authorize(user, PolicyAction.PROJECT_VIEW, project, enforce=False):
        raise NotFound("Project not found.")
    return project


def get_project_task_summary(project: Project) -> dict[str, int]:
    """Compute task counts by status in a single aggregate query."""
    agg = Task.objects.filter(project=project).aggregate(
        total=Count("id"),
        todo=Count("id", filter=Q(status=TaskStatus.TODO)),
        in_progress=Count("id", filter=Q(status=TaskStatus.IN_PROGRESS)),
        completed=Count("id", filter=Q(status=TaskStatus.COMPLETED)),
    )
    return {
        "total": agg["total"] or 0,
        "todo": agg["todo"] or 0,
        "in_progress": agg["in_progress"] or 0,
        "completed": agg["completed"] or 0,
    }


def list_user_projects(user: User):
    """List only projects where the authenticated user is a ProjectMember."""
    return (
        Project.objects.filter(memberships__user=user)
        .select_related("owner")
        .annotate(
            member_count=Count("memberships", distinct=True),
            task_count=Count("tasks", distinct=True),
        )
        .order_by("-created_at")
    )


@transaction.atomic
def create_project(*, user: User, name: str, description: str = "") -> tuple[Project, dict[str, int]]:
    """Create a project and automatically add its owner as a ProjectMember atomically."""
    project = Project.objects.create(
        name=name.strip(),
        description=(description or "").strip(),
        owner=user,
    )
    ProjectMember.objects.create(project=project, user=user)
    project = (
        Project.objects.select_related("owner")
        .prefetch_related("memberships__user")
        .get(pk=project.pk)
    )
    return project, {"total": 0, "todo": 0, "in_progress": 0, "completed": 0}


def retrieve_project(*, user: User, project_id: int) -> tuple[Project, dict[str, int]]:
    """Retrieve a project's details, members, and task summary after PBAC check."""
    project = _get_visible_project_or_404(user, project_id)
    project = (
        Project.objects.select_related("owner")
        .prefetch_related("memberships__user", "memberships__project")
        .get(pk=project.pk)
    )
    return project, get_project_task_summary(project)


@transaction.atomic
def update_project(*, user: User, project_id: int, name: str, description: str = "") -> tuple[Project, dict[str, int]]:
    """Update a project after PBAC ownership enforcement."""
    project = _get_visible_project_or_404(user, project_id)
    authorize(user, PolicyAction.PROJECT_UPDATE, project)

    project.name = name.strip()
    project.description = (description or "").strip()
    project.save(update_fields=["name", "description", "updated_at"])

    project = (
        Project.objects.select_related("owner")
        .prefetch_related("memberships__user", "memberships__project")
        .get(pk=project.pk)
    )
    return project, get_project_task_summary(project)


@transaction.atomic
def delete_project(*, user: User, project_id: int) -> None:
    """Delete a project (cascading to memberships and tasks) after PBAC ownership check."""
    project = _get_visible_project_or_404(user, project_id)
    authorize(user, PolicyAction.PROJECT_DELETE, project)
    project.delete()


def list_project_members(*, user: User, project_id: int):
    """List members of a project after PBAC project:view check."""
    project = _get_visible_project_or_404(user, project_id)
    return (
        ProjectMember.objects.filter(project=project)
        .select_related("user", "project")
        .order_by("joined_at")
    )


@transaction.atomic
def add_project_member(
    *,
    user: User,
    project_id: int,
    target_user_id: int | None = None,
    target_email: str | None = None,
) -> ProjectMember:
    """Add an existing user to a project after PBAC project:manage_members check."""
    project = _get_visible_project_or_404(user, project_id)
    authorize(user, PolicyAction.PROJECT_MANAGE_MEMBERS, project)

    target_user = None
    if target_user_id is not None:
        target_user = User.objects.filter(pk=target_user_id, is_active=True).first()
    elif target_email:
        target_user = User.objects.filter(email=target_email.strip().lower(), is_active=True).first()

    if target_user is None:
        raise NotFound("Target user does not exist.")

    if ProjectMember.objects.filter(project=project, user=target_user).exists():
        raise ConflictError(
            message="User is already a member of this project.",
            errors={"member": ["User is already a member of this project."]},
        )

    try:
        membership = ProjectMember.objects.create(project=project, user=target_user)
    except IntegrityError as exc:
        raise ConflictError(
            message="User is already a member of this project.",
            errors={"member": ["User is already a member of this project."]},
        ) from exc

    return ProjectMember.objects.select_related("user", "project").get(pk=membership.pk)


@transaction.atomic
def remove_project_member(*, user: User, project_id: int, target_user_id: int) -> None:
    """
    Remove a member from a project after PBAC project:manage_members check.

    The project owner can never be removed. Removing a member unassigns their
    tasks in this project (assignee = NULL).
    """
    project = _get_visible_project_or_404(user, project_id)
    authorize(user, PolicyAction.PROJECT_MANAGE_MEMBERS, project)

    if target_user_id == project.owner_id:
        raise ValidationError({"user_id": ["The project owner cannot be removed from the project."]})

    membership = ProjectMember.objects.filter(project=project, user_id=target_user_id).first()
    if membership is None:
        raise NotFound("Project member not found.")

    Task.objects.filter(project=project, assignee_id=target_user_id).update(assignee=None)
    membership.delete()
