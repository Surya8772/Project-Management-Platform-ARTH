"""API tests for Project CRUD and ProjectMember management."""

import pytest

from apps.projects.models import Project, ProjectMember
from apps.tasks.models import Task


@pytest.mark.django_db
class TestProjectsAndMembersAPI:
    def test_create_project_adds_owner_membership_and_lists_scoped(self, auth_client):
        c_owner, owner = auth_client()
        c_other, _ = auth_client()

        res = c_owner.post(
            "/api/projects",
            {"name": "Project Apollo", "description": "Core platform"},
            format="json",
        )
        assert res.status_code == 201
        pid = res.data["data"]["id"]
        assert res.data["data"]["owner"]["id"] == owner.id
        assert res.data["data"]["member_count"] == 1
        assert ProjectMember.objects.filter(project_id=pid, user=owner).exists()

        # Owner sees it; non-member does not
        assert len(c_owner.get("/api/projects").data["data"]) == 1
        assert len(c_other.get("/api/projects").data["data"]) == 0

    def test_retrieve_update_delete_project_pbac(self, auth_client, create_user):
        c_owner, owner = auth_client()
        c_member, member = auth_client()
        c_outsider, _ = auth_client()

        pid = c_owner.post("/api/projects", {"name": "Alpha"}, format="json").data["data"]["id"]
        c_owner.post(f"/api/projects/{pid}/members", {"user_id": member.id}, format="json")

        # Outsider gets 404 (hides existence)
        assert c_outsider.get(f"/api/projects/{pid}").status_code == 404
        assert c_outsider.put(f"/api/projects/{pid}", {"name": "X"}, format="json").status_code == 404
        assert c_outsider.delete(f"/api/projects/{pid}").status_code == 404

        # Member can view (200), cannot update/delete (403)
        detail = c_member.get(f"/api/projects/{pid}")
        assert detail.status_code == 200
        assert len(detail.data["data"]["members"]) == 2
        assert "task_summary" in detail.data["data"]
        assert c_member.put(f"/api/projects/{pid}", {"name": "Hack"}, format="json").status_code == 403
        assert c_member.delete(f"/api/projects/{pid}").status_code == 403

        # Owner can update (200) and delete (204 cascades)
        upd = c_owner.put(f"/api/projects/{pid}", {"name": "Alpha v2", "description": "Updated"}, format="json")
        assert upd.status_code == 200
        assert upd.data["data"]["name"] == "Alpha v2"

        Task.objects.create(project_id=pid, title="Cascade task", created_by=owner)
        assert c_owner.delete(f"/api/projects/{pid}").status_code == 204
        assert Project.objects.count() == 0
        assert ProjectMember.objects.count() == 0
        assert Task.objects.count() == 0

    def test_membership_add_duplicate_nonexistent_and_remove_unassigns_tasks(self, auth_client):
        c_owner, owner = auth_client()
        c_member, member = auth_client()
        c_mem2, member2 = auth_client()

        pid = c_owner.post("/api/projects", {"name": "TeamSpace"}, format="json").data["data"]["id"]

        # Add by email & user_id
        assert c_owner.post(f"/api/projects/{pid}/members", {"email": member.email}, format="json").status_code == 201
        assert c_owner.post(f"/api/projects/{pid}/members", {"user_id": member.id}, format="json").status_code == 409
        assert c_owner.post(f"/api/projects/{pid}/members", {"user_id": 999999}, format="json").status_code == 404

        # Non-owner member cannot manage members (403)
        assert c_member.post(f"/api/projects/{pid}/members", {"user_id": member2.id}, format="json").status_code == 403
        assert c_member.delete(f"/api/projects/{pid}/members/{owner.id}").status_code == 403

        # Owner cannot be removed (400)
        assert c_owner.delete(f"/api/projects/{pid}/members/{owner.id}").status_code == 400

        # Removing member unassigns their tasks in that project
        t = Task.objects.create(project_id=pid, title="Assigned Task", created_by=owner, assignee=member)
        assert c_owner.delete(f"/api/projects/{pid}/members/{member.id}").status_code == 204
        t.refresh_from_db()
        assert t.assignee_id is None
        assert c_member.get(f"/api/projects/{pid}").status_code == 404
