"""Unit tests for the centralized PBAC policy engine (full scenario matrix)."""

import pytest
from django.contrib.auth.models import AnonymousUser

from apps.authorization.authorization_errors import (
    AuthorizationDeniedError,
    TaskCompletionPolicyError,
    UnknownPolicyActionError,
)
from apps.authorization.policy_engine import PolicyAction, authorize, evaluate_policy
from apps.projects.models import Project, ProjectMember
from apps.tasks.models import Task, TaskStatus
from apps.users.models import User


@pytest.fixture
def pbac_fixture(db):
    owner = User.objects.create_user(email="owner@example.com", name="Owner", password="Password123!")
    member = User.objects.create_user(email="member@example.com", name="Member", password="Password123!")
    creator = User.objects.create_user(email="creator@example.com", name="Creator", password="Password123!")
    assignee = User.objects.create_user(email="assignee@example.com", name="Assignee", password="Password123!")
    outsider = User.objects.create_user(email="outsider@example.com", name="Outsider", password="Password123!")

    project = Project.objects.create(name="ARTH Core", description="Platform", owner=owner)
    for usr in (owner, member, creator, assignee):
        ProjectMember.objects.create(project=project, user=usr)

    todo_task = Task.objects.create(
        project=project,
        title="Implement PBAC",
        description="Build policy engine",
        created_by=creator,
        assignee=assignee,
        status=TaskStatus.TODO,
    )
    in_progress_task = Task.objects.create(
        project=project,
        title="Build API",
        description="Wire services",
        created_by=creator,
        assignee=assignee,
        status=TaskStatus.IN_PROGRESS,
    )
    return {
        "owner": owner,
        "member": member,
        "creator": creator,
        "assignee": assignee,
        "outsider": outsider,
        "project": project,
        "todo_task": todo_task,
        "in_progress_task": in_progress_task,
    }


@pytest.mark.django_db
class TestPBACMatrix:
    """Verify every required Allow and Deny case from the PBAC specification."""

    def test_member_views_project_allowed(self, pbac_fixture):
        assert authorize(pbac_fixture["member"], PolicyAction.PROJECT_VIEW, pbac_fixture["project"]) is True

    def test_non_member_views_project_denied(self, pbac_fixture):
        assert (
            authorize(pbac_fixture["outsider"], PolicyAction.PROJECT_VIEW, pbac_fixture["project"], enforce=False)
            is False
        )
        with pytest.raises(AuthorizationDeniedError):
            authorize(pbac_fixture["outsider"], PolicyAction.PROJECT_VIEW, pbac_fixture["project"])

    def test_owner_updates_project_allowed(self, pbac_fixture):
        assert authorize(pbac_fixture["owner"], PolicyAction.PROJECT_UPDATE, pbac_fixture["project"]) is True

    def test_member_updates_project_denied(self, pbac_fixture):
        assert (
            authorize(pbac_fixture["member"], PolicyAction.PROJECT_UPDATE, pbac_fixture["project"], enforce=False)
            is False
        )
        with pytest.raises(AuthorizationDeniedError):
            authorize(pbac_fixture["member"], PolicyAction.PROJECT_UPDATE, pbac_fixture["project"])

    def test_owner_deletes_project_allowed(self, pbac_fixture):
        assert authorize(pbac_fixture["owner"], PolicyAction.PROJECT_DELETE, pbac_fixture["project"]) is True

    def test_non_owner_deletes_project_denied(self, pbac_fixture):
        with pytest.raises(AuthorizationDeniedError):
            authorize(pbac_fixture["member"], PolicyAction.PROJECT_DELETE, pbac_fixture["project"])
        with pytest.raises(AuthorizationDeniedError):
            authorize(pbac_fixture["outsider"], PolicyAction.PROJECT_DELETE, pbac_fixture["project"])

    def test_owner_manages_members_allowed_and_non_owner_denied(self, pbac_fixture):
        assert authorize(pbac_fixture["owner"], PolicyAction.PROJECT_MANAGE_MEMBERS, pbac_fixture["project"]) is True
        with pytest.raises(AuthorizationDeniedError):
            authorize(pbac_fixture["member"], PolicyAction.PROJECT_MANAGE_MEMBERS, pbac_fixture["project"])

    def test_member_creates_task_allowed(self, pbac_fixture):
        assert authorize(pbac_fixture["member"], PolicyAction.TASK_CREATE, pbac_fixture["project"]) is True

    def test_non_member_creates_task_denied(self, pbac_fixture):
        assert (
            authorize(pbac_fixture["outsider"], PolicyAction.TASK_CREATE, pbac_fixture["project"], enforce=False)
            is False
        )
        with pytest.raises(AuthorizationDeniedError):
            authorize(pbac_fixture["outsider"], PolicyAction.TASK_CREATE, pbac_fixture["project"])

    def test_creator_updates_task_allowed(self, pbac_fixture):
        assert authorize(pbac_fixture["creator"], PolicyAction.TASK_UPDATE, pbac_fixture["todo_task"]) is True

    def test_assignee_updates_task_allowed(self, pbac_fixture):
        assert authorize(pbac_fixture["assignee"], PolicyAction.TASK_UPDATE, pbac_fixture["todo_task"]) is True

    def test_unrelated_user_updates_task_denied(self, pbac_fixture):
        assert (
            authorize(pbac_fixture["member"], PolicyAction.TASK_UPDATE, pbac_fixture["todo_task"], enforce=False)
            is False
        )
        with pytest.raises(AuthorizationDeniedError):
            authorize(pbac_fixture["member"], PolicyAction.TASK_UPDATE, pbac_fixture["todo_task"])
        with pytest.raises(AuthorizationDeniedError):
            authorize(pbac_fixture["outsider"], PolicyAction.TASK_UPDATE, pbac_fixture["todo_task"])

    def test_owner_deletes_todo_task_allowed(self, pbac_fixture):
        assert authorize(pbac_fixture["owner"], PolicyAction.TASK_DELETE, pbac_fixture["todo_task"]) is True

    def test_owner_deletes_in_progress_task_denied(self, pbac_fixture):
        assert (
            authorize(
                pbac_fixture["owner"],
                PolicyAction.TASK_DELETE,
                pbac_fixture["in_progress_task"],
                enforce=False,
            )
            is False
        )
        with pytest.raises(AuthorizationDeniedError):
            authorize(pbac_fixture["owner"], PolicyAction.TASK_DELETE, pbac_fixture["in_progress_task"])

    def test_non_owner_deletes_todo_task_denied(self, pbac_fixture):
        with pytest.raises(AuthorizationDeniedError):
            authorize(pbac_fixture["creator"], PolicyAction.TASK_DELETE, pbac_fixture["todo_task"])

    def test_complete_task_without_assignee_denied(self, pbac_fixture):
        task = Task.objects.create(
            project=pbac_fixture["project"],
            title="Unassigned task",
            description="Has description",
            created_by=pbac_fixture["creator"],
            assignee=None,
        )
        assert authorize(pbac_fixture["creator"], PolicyAction.TASK_COMPLETE, task, enforce=False) is False
        with pytest.raises(TaskCompletionPolicyError):
            authorize(pbac_fixture["creator"], PolicyAction.TASK_COMPLETE, task)

    def test_complete_task_with_incomplete_required_fields_denied(self, pbac_fixture):
        task_no_desc = Task.objects.create(
            project=pbac_fixture["project"],
            title="Valid title",
            description="   ",
            created_by=pbac_fixture["creator"],
            assignee=pbac_fixture["assignee"],
        )
        assert authorize(pbac_fixture["assignee"], PolicyAction.TASK_COMPLETE, task_no_desc, enforce=False) is False
        with pytest.raises(TaskCompletionPolicyError):
            authorize(pbac_fixture["assignee"], PolicyAction.TASK_COMPLETE, task_no_desc)

        task_no_title = Task(
            project=pbac_fixture["project"],
            title="",
            description="Valid description",
            created_by=pbac_fixture["creator"],
            assignee=pbac_fixture["assignee"],
        )
        assert authorize(pbac_fixture["assignee"], PolicyAction.TASK_COMPLETE, task_no_title, enforce=False) is False
        with pytest.raises(TaskCompletionPolicyError):
            authorize(pbac_fixture["assignee"], PolicyAction.TASK_COMPLETE, task_no_title)

    def test_complete_task_with_assignee_and_required_fields_allowed(self, pbac_fixture):
        assert authorize(pbac_fixture["assignee"], PolicyAction.TASK_COMPLETE, pbac_fixture["todo_task"]) is True

    def test_unauthenticated_and_unknown_action_fail_closed(self, pbac_fixture):
        decision = evaluate_policy(AnonymousUser(), PolicyAction.PROJECT_VIEW, pbac_fixture["project"])
        assert decision.allowed is False
        with pytest.raises(UnknownPolicyActionError):
            authorize(pbac_fixture["owner"], "project:unknown", pbac_fixture["project"])
