"""API tests for Task CRUD, completion policy, global search, filters, and pagination."""

import pytest


@pytest.mark.django_db
class TestTasksAPI:
    def _setup_project(self, auth_client):
        c_owner, owner = auth_client()
        c_creator, creator = auth_client()
        c_assignee, assignee = auth_client()
        c_other_mem, other_mem = auth_client()
        c_outsider, outsider = auth_client()

        pid = c_owner.post("/api/projects", {"name": "Core"}, format="json").data["data"]["id"]
        for usr in (creator, assignee, other_mem):
            c_owner.post(f"/api/projects/{pid}/members", {"user_id": usr.id}, format="json")

        return {
            "pid": pid,
            "c_owner": c_owner,
            "owner": owner,
            "c_creator": c_creator,
            "creator": creator,
            "c_assignee": c_assignee,
            "assignee": assignee,
            "c_other_mem": c_other_mem,
            "other_mem": other_mem,
            "c_outsider": c_outsider,
            "outsider": outsider,
        }

    def test_create_task_member_vs_non_member_and_assignee_validation(self, auth_client):
        ctx = self._setup_project(auth_client)

        # Outsider gets 404
        assert (
            ctx["c_outsider"]
            .post(f"/api/projects/{ctx['pid']}/tasks", {"title": "Stealth"}, format="json")
            .status_code
            == 404
        )

        # Assignee must be project member
        assert (
            ctx["c_creator"]
            .post(
                f"/api/projects/{ctx['pid']}/tasks",
                {"title": "Bad Assignee", "assignee_id": ctx["outsider"].id},
                format="json",
            )
            .status_code
            == 400
        )

        # Valid create defaults to Todo and sets created_by
        res = ctx["c_creator"].post(
            f"/api/projects/{ctx['pid']}/tasks",
            {
                "title": "Build endpoint",
                "description": "Implement REST view",
                "priority": "High",
                "assignee_id": ctx["assignee"].id,
            },
            format="json",
        )
        assert res.status_code == 201
        assert res.data["data"]["status"] == "Todo"
        assert res.data["data"]["created_by"]["id"] == ctx["creator"].id

    def test_update_task_pbac_and_completion_policy(self, auth_client):
        ctx = self._setup_project(auth_client)
        tid = ctx["c_creator"].post(
            f"/api/projects/{ctx['pid']}/tasks",
            {"title": "Incomplete Task", "description": ""},
            format="json",
        ).data["data"]["id"]

        # Unrelated project member cannot update (403)
        assert ctx["c_other_mem"].patch(f"/api/tasks/{tid}", {"title": "Hack"}, format="json").status_code == 403
        # Outsider gets 404
        assert ctx["c_outsider"].get(f"/api/tasks/{tid}").status_code == 404

        # Cannot complete without assignee
        assert ctx["c_creator"].patch(f"/api/tasks/{tid}", {"status": "Completed"}, format="json").status_code == 422

        # Assign member with Completed while description is still empty -> 422 (atomic, not saved)
        assert (
            ctx["c_creator"]
            .patch(
                f"/api/tasks/{tid}",
                {"assignee_id": ctx["assignee"].id, "status": "Completed"},
                format="json",
            )
            .status_code
            == 422
        )

        # Assign member first (200), then assignee completes with description (200)
        assert (
            ctx["c_creator"]
            .patch(f"/api/tasks/{tid}", {"assignee_id": ctx["assignee"].id}, format="json")
            .status_code
            == 200
        )
        ok = ctx["c_assignee"].patch(
            f"/api/tasks/{tid}",
            {"description": "Full specs", "status": "Completed"},
            format="json",
        )
        assert ok.status_code == 200
        assert ok.data["data"]["status"] == "Completed"

    def test_delete_task_todo_and_owner_only(self, auth_client):
        ctx = self._setup_project(auth_client)
        tid = ctx["c_creator"].post(
            f"/api/projects/{ctx['pid']}/tasks",
            {"title": "Delete target", "description": "Notes"},
            format="json",
        ).data["data"]["id"]

        # Creator (non-owner) cannot delete Todo task
        assert ctx["c_creator"].delete(f"/api/tasks/{tid}").status_code == 403

        # Move to In Progress -> even owner cannot delete
        ctx["c_creator"].patch(f"/api/tasks/{tid}", {"status": "In Progress"}, format="json")
        assert ctx["c_owner"].delete(f"/api/tasks/{tid}").status_code == 403

        # Revert to Todo -> owner deletes successfully
        ctx["c_creator"].patch(f"/api/tasks/{tid}", {"status": "Todo"}, format="json")
        assert ctx["c_owner"].delete(f"/api/tasks/{tid}").status_code == 204

    def test_global_search_filters_pagination_and_no_leakage(self, auth_client):
        ctx = self._setup_project(auth_client)
        secret_pid = ctx["c_outsider"].post("/api/projects", {"name": "Secret"}, format="json").data["data"]["id"]
        ctx["c_outsider"].post(
            f"/api/projects/{secret_pid}/tasks",
            {"title": "Secret Alpha", "description": "Hidden payload"},
            format="json",
        )

        # Create 3 tasks in visible project
        t1 = ctx["c_creator"].post(
            f"/api/projects/{ctx['pid']}/tasks",
            {"title": "Alpha API", "description": "Build auth", "priority": "High", "assignee_id": ctx["assignee"].id},
            format="json",
        ).data["data"]["id"]
        ctx["c_creator"].patch(f"/api/tasks/{t1}", {"status": "In Progress"}, format="json")

        ctx["c_creator"].post(
            f"/api/projects/{ctx['pid']}/tasks",
            {"title": "Beta UI", "description": "Alpha grid", "priority": "Low"},
            format="json",
        )
        ctx["c_creator"].post(
            f"/api/projects/{ctx['pid']}/tasks",
            {"title": "Gamma Docs", "description": "Write readme", "priority": "Medium"},
            format="json",
        )

        # Combined filter: search='Alpha' + status='In Progress' + priority='High'
        res = ctx["c_other_mem"].get(
            f"/api/tasks?search=Alpha&status=In%20Progress&priority=High&project_id={ctx['pid']}&page=1&limit=10"
        )
        assert res.status_code == 200
        assert res.data["data"]["total_records"] == 1
        assert res.data["data"]["tasks"][0]["id"] == t1

        # Pagination check (limit=2 across 3 visible tasks)
        page1 = ctx["c_other_mem"].get("/api/tasks?page=1&limit=2")
        page2 = ctx["c_other_mem"].get("/api/tasks?page=2&limit=2")
        assert page1.data["data"]["total_records"] == 3
        assert page1.data["data"]["total_pages"] == 2
        assert len(page1.data["data"]["tasks"]) == 2
        assert len(page2.data["data"]["tasks"]) == 1

        # No leakage from outsider's project even when targeted by project_id
        leak = ctx["c_other_mem"].get(f"/api/tasks?search=Secret&project_id={secret_pid}")
        assert leak.status_code == 200
        assert leak.data["data"]["total_records"] == 0

        # Query validation errors
        assert ctx["c_other_mem"].get("/api/tasks?status=Unknown").status_code == 400
        assert ctx["c_other_mem"].get("/api/tasks?priority=Critical").status_code == 400
        assert ctx["c_other_mem"].get("/api/tasks?page=0").status_code == 400
        assert ctx["c_other_mem"].get("/api/tasks?limit=101").status_code == 400
