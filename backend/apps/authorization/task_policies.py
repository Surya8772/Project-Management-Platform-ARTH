"""PBAC policies for Task actions (zero RBAC)."""

from apps.authorization.project_policies import is_project_member, is_project_owner
from apps.projects.models import Project
from apps.tasks.models import Task, TaskStatus


def can_create_task(user, project: Project) -> tuple[bool, str]:
    """Policy 4 (task:create): user is a member of the target project."""
    if is_project_member(user, project):
        return True, ""
    return False, "Only project members can create tasks in this project."


def can_update_task(user, task: Task) -> tuple[bool, str]:
    """Policy 5 (task:update): user is the task creator OR the task assignee."""
    if user is None or task is None or not getattr(user, "is_authenticated", False):
        return False, "Authentication is required to update a task."
    is_creator = task.created_by_id == user.pk
    is_assignee = task.assignee_id is not None and task.assignee_id == user.pk
    if is_creator or is_assignee:
        return True, ""
    return False, "Only the task creator or assignee can update this task."


def can_delete_task(user, task: Task) -> tuple[bool, str]:
    """Policy 6 (task:delete): task.status == Todo AND user is the project owner."""
    if user is None or task is None or not getattr(user, "is_authenticated", False):
        return False, "Authentication is required to delete a task."
    if task.status != TaskStatus.TODO:
        return False, "Only tasks with status 'Todo' can be deleted."
    if not is_project_owner(user, task.project):
        return False, "Only the project owner can delete tasks."
    return True, ""


def can_complete_task(user, task: Task) -> tuple[bool, str]:
    """Policy 7 (task:complete): task has an assignee AND non-empty title + description."""
    if user is None or task is None or not getattr(user, "is_authenticated", False):
        return False, "Authentication is required to complete a task."

    missing: list[str] = []
    if task.assignee_id is None and getattr(task, "assignee", None) is None:
        missing.append("an assignee")
    if not (getattr(task, "title", "") or "").strip():
        missing.append("a non-empty title")
    if not (getattr(task, "description", "") or "").strip():
        missing.append("a non-empty description")

    if missing:
        joined = ", ".join(missing)
        return False, f"Task cannot be marked Completed because it is missing {joined}."
    return True, ""
