"""Dashboard scoping tests and full User A / User B end-to-end workflow test."""

import pytest

from apps.projects.models import Project, ProjectMember
from apps.tasks.models import Task, TaskStatus


@pytest.mark.django_db
class TestDashboardScoping:
    def test_dashboard_stats_user_scoped_and_excludes_non_member_projects(self, auth_client, create_user):
        c_a, user_a = auth_client()
        user_b = create_user(email="b_dash@example.com")

        # Empty user returns zeros
        empty_res = c_a.get("/api/dashboard/stats")
        assert empty_res.status_code == 200
        assert empty_res.data["data"] == {
            "total_projects": 0,
            "active_projects": 0,
            "total_tasks": 0,
            "completed_tasks": 0,
            "pending_tasks": 0,
        }

        # P1: active (has Todo + Completed)
        p1 = Project.objects.create(name="Active Proj", owner=user_a)
        ProjectMember.objects.create(project=p1, user=user_a)
        Task.objects.create(project=p1, title="T1", description="D1", created_by=user_a, status=TaskStatus.TODO)
        Task.objects.create(project=p1, title="T2", description="D2", created_by=user_a, status=TaskStatus.COMPLETED)

        # P2: only Completed tasks -> NOT active
        p2 = Project.objects.create(name="Done Proj", owner=user_a)
        ProjectMember.objects.create(project=p2, user=user_a)
        Task.objects.create(project=p2, title="T3", description="D3", created_by=user_a, status=TaskStatus.COMPLETED)

        # P3: no tasks -> NOT active
        p3 = Project.objects.create(name="Empty Proj", owner=user_a)
        ProjectMember.objects.create(project=p3, user=user_a)

        # P4: User B private project (must NEVER leak to User A)
        p4 = Project.objects.create(name="Private B", owner=user_b)
        ProjectMember.objects.create(project=p4, user=user_b)
        Task.objects.create(project=p4, title="B1", description="DB", created_by=user_b, status=TaskStatus.TODO)

        stats = c_a.get("/api/dashboard/stats").data["data"]
        assert stats == {
            "total_projects": 3,
            "active_projects": 1,
            "total_tasks": 3,
            "completed_tasks": 2,
            "pending_tasks": 1,
        }


@pytest.mark.django_db
class TestEndToEndUserAUserBWorkflow:
    def test_full_collaborative_lifecycle_user_a_and_user_b(self, api_client):
        # 1. User A and User B register and log in
        assert (
            api_client.post(
                "/api/auth/register",
                {"name": "User A", "email": "usera@example.com", "password": "StrongPassword!99"},
                format="json",
            ).status_code
            == 201
        )
        assert (
            api_client.post(
                "/api/auth/register",
                {"name": "User B", "email": "userb@example.com", "password": "StrongPassword!99"},
                format="json",
            ).status_code
            == 201
        )

        login_a = api_client.post(
            "/api/auth/login",
            {"email": "usera@example.com", "password": "StrongPassword!99"},
            format="json",
        ).data["data"]
        login_b = api_client.post(
            "/api/auth/login",
            {"email": "userb@example.com", "password": "StrongPassword!99"},
            format="json",
        ).data["data"]

        token_a, refresh_a, user_a_id = login_a["access"], login_a["refresh"], login_a["user"]["id"]
        token_b, user_b_id = login_b["access"], login_b["user"]["id"]

        # 2. User A creates shared project P1 and private project P2
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token_a}")
        p1_id = api_client.post(
            "/api/projects",
            {"name": "Shared Roadmap", "description": "Joint engineering work"},
            format="json",
        ).data["data"]["id"]
        p2_id = api_client.post(
            "/api/projects",
            {"name": "Private Vault", "description": "Owner only"},
            format="json",
        ).data["data"]["id"]

        # 3. User B cannot access P1 or P2 before membership
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token_b}")
        assert api_client.get(f"/api/projects/{p1_id}").status_code == 404
        assert api_client.get(f"/api/projects/{p2_id}").status_code == 404
        assert api_client.get("/api/projects").data["data"] == []

        # 4. User A invites User B to P1
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token_a}")
        assert (
            api_client.post(
                f"/api/projects/{p1_id}/members",
                {"email": "userb@example.com"},
                format="json",
            ).status_code
            == 201
        )

        # 5. User B creates task T1, validates completion rules, and completes T1
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token_b}")
        assert len(api_client.get("/api/projects").data["data"]) == 1
        t1_id = api_client.post(
            f"/api/projects/{p1_id}/tasks",
            {"title": "Implement OAuth", "description": "", "priority": "High", "assignee_id": user_b_id},
            format="json",
        ).data["data"]["id"]

        # Missing description blocks completion (422)
        assert api_client.patch(f"/api/tasks/{t1_id}", {"status": "Completed"}, format="json").status_code == 422

        # Adding description allows completion (200)
        assert (
            api_client.patch(
                f"/api/tasks/{t1_id}",
                {"description": "JWT Bearer + Refresh blacklisting", "status": "Completed"},
                format="json",
            ).status_code
            == 200
        )

        # 6. User A creates Todo task T2 assigned to User B
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token_a}")
        t2_id = api_client.post(
            f"/api/projects/{p1_id}/tasks",
            {"title": "Write E2E Tests", "description": "Cover PBAC", "assignee_id": user_b_id},
            format="json",
        ).data["data"]["id"]

        # User B (non-owner) cannot delete T2 or update P1
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token_b}")
        assert api_client.delete(f"/api/tasks/{t2_id}").status_code == 403
        assert api_client.put(f"/api/projects/{p1_id}", {"name": "Renamed"}, format="json").status_code == 403

        # User B dashboard stats reflect only P1 (1 active project, 2 tasks: 1 completed, 1 pending)
        b_stats = api_client.get("/api/dashboard/stats").data["data"]
        assert b_stats == {
            "total_projects": 1,
            "active_projects": 1,
            "total_tasks": 2,
            "completed_tasks": 1,
            "pending_tasks": 1,
        }

        # 7. User A removes User B from P1 -> T2 becomes unassigned & User B loses P1 access
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token_a}")
        assert api_client.delete(f"/api/projects/{p1_id}/members/{user_b_id}").status_code == 204
        t2_after = api_client.get(f"/api/tasks/{t2_id}").data["data"]
        assert t2_after["assignee"] is None

        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token_b}")
        assert api_client.get(f"/api/projects/{p1_id}").status_code == 404
        assert api_client.get("/api/dashboard/stats").data["data"]["total_projects"] == 0

        # 8. User A logs out -> refresh token blacklisted
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token_a}")
        assert api_client.post("/api/auth/logout", {"refresh": refresh_a}, format="json").status_code == 200
        assert api_client.post("/api/auth/token/refresh", {"refresh": refresh_a}, format="json").status_code == 401
        assert user_a_id != user_b_id
