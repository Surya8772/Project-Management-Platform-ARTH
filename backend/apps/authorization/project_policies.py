"""PBAC policies for Project and ProjectMember actions (zero RBAC)."""

from apps.projects.models import Project, ProjectMember


def is_project_member(user, project: Project) -> bool:
    """Return True if the user belongs to the given project."""
    if user is None or project is None or not getattr(user, "is_authenticated", False):
        return False
    return ProjectMember.objects.filter(project_id=project.pk, user_id=user.pk).exists()


def is_project_owner(user, project: Project) -> bool:
    """Return True if the user is the owner of the given project."""
    if user is None or project is None or not getattr(user, "is_authenticated", False):
        return False
    return project.owner_id == user.pk


def can_view_project(user, project: Project) -> tuple[bool, str]:
    """Policy 1 (project:view): user is a member of the project."""
    if is_project_member(user, project):
        return True, ""
    return False, "Only project members can view this project."


def can_update_project(user, project: Project) -> tuple[bool, str]:
    """Policy 2 (project:update): user is the project owner."""
    if is_project_owner(user, project):
        return True, ""
    return False, "Only the project owner can update this project."


def can_delete_project(user, project: Project) -> tuple[bool, str]:
    """Policy 3 (project:delete): user is the project owner."""
    if is_project_owner(user, project):
        return True, ""
    return False, "Only the project owner can delete this project."


def can_manage_project_members(user, project: Project) -> tuple[bool, str]:
    """Membership policy (project:manage_members): user is the project owner."""
    if is_project_owner(user, project):
        return True, ""
    return False, "Only the project owner can add or remove project members."
