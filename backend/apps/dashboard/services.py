"""Service layer for user-scoped dashboard aggregate queries."""

from django.db.models import Count, Q

from apps.projects.models import ProjectMember
from apps.tasks.models import Task, TaskStatus
from apps.users.models import User


def get_user_dashboard_stats(user: User) -> dict[str, int]:
    """
    Compute user-scoped dashboard statistics using efficient aggregate queries.

    Definitions:
    - total_projects: projects where user is a ProjectMember
    - active_projects: visible projects with at least one task != Completed
    - total_tasks: tasks across visible projects
    - completed_tasks: tasks across visible projects with status == Completed
    - pending_tasks: tasks across visible projects with status != Completed
    """
    visible_project_ids = ProjectMember.objects.filter(user=user).values("project_id")
    total_projects = ProjectMember.objects.filter(user=user).count()

    agg = Task.objects.filter(project_id__in=visible_project_ids).aggregate(
        total_tasks=Count("id"),
        completed_tasks=Count("id", filter=Q(status=TaskStatus.COMPLETED)),
        pending_tasks=Count("id", filter=~Q(status=TaskStatus.COMPLETED)),
        active_projects=Count(
            "project_id",
            filter=~Q(status=TaskStatus.COMPLETED),
            distinct=True,
        ),
    )

    return {
        "total_projects": total_projects,
        "active_projects": agg["active_projects"] or 0,
        "total_tasks": agg["total_tasks"] or 0,
        "completed_tasks": agg["completed_tasks"] or 0,
        "pending_tasks": agg["pending_tasks"] or 0,
    }
