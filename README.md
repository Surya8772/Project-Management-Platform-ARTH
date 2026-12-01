# ARTH Project Management Platform

A lightweight Jira/Trello-style collaborative Project Management Platform built with **Django 5**, **Django REST Framework**, **MySQL 8 (`utf8mb4`)**, **React (Vite + Tailwind CSS)**, **Three.js / React Three Fiber**, and **Docker Compose** — governed strictly by **centralized Policy-Based Access Control (PBAC)** with zero RBAC roles or groups.

---

## Table of Contents
1. [Project Overview](#project-overview)
2. [Technology Stack](#technology-stack)
3. [Architecture Overview](#architecture-overview)
4. [Database Schema](#database-schema)
5. [PBAC Implementation](#pbac-implementation)
6. [Installation (Local Development)](#installation-local-development)
7. [Docker Instructions & URLs](#docker-instructions--urls)
8. [API Documentation](#api-documentation)
9. [Environment Variables](#environment-variables)
10. [Testing Instructions](#testing-instructions)
11. [Assumptions & Trade-offs](#assumptions--trade-offs)

---

## Project Overview

ARTH enables teams to organize work into scoped projects, invite collaborators, manage tasks across `Todo`, `In Progress`, and `Completed` states, search and filter globally across accessible projects, and inspect project/task distributions through both tabular views and interactive 3D spatial visualizations.

Key capabilities:
- **Email + Argon2 + JWT Auth** with short-lived access tokens, automatic Axios token refresh queuing, and server-side refresh token blacklisting on logout.
- **Centralized PBAC Engine** (`authorize(user, action, resource)`) enforcing 7 mandatory policies plus membership management with **zero RBAC**.
- **Strict Tenant/Project Isolation** across dashboard statistics, project listings, task details, and global search.
- **`heydamir/unslop`-crafted UI** with a light graphite neutral ramp, `tabular-nums`, drag-and-drop project creation, and interactive 3D project/task models.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Backend** | Python 3.10, Django 5.1, Django REST Framework, `djangorestframework-simplejwt` (`token_blacklist`), `django[argon2]`, `django-cors-headers`, `django-filter`, `python-decouple`, `drf-spectacular`, Gunicorn |
| **Database** | MySQL 8.0 (`utf8mb4` / `utf8mb4_unicode_ci`), `mysqlclient` |
| **Frontend** | React 18 (Vite 6), React Router v7, Axios, Tailwind CSS, Lucide Icons, Three.js (`@react-three/fiber`, `@react-three/drei`) |
| **UI Design System** | [`heydamir/unslop`](https://github.com/heydamir/unslop.git) (integrated in `.agent/skills/unslop/`) |
| **Testing** | `pytest`, `pytest-django` |
| **DevOps** | Docker (multi-stage frontend + Nginx, Python slim backend), Docker Compose |

---

## Architecture Overview

See [docs/architecture.md](docs/architecture.md) for detailed sequence and flow diagrams.

- **Frontend (`frontend/src/`):** React SPA organized into `layouts/`, `pages/`, `components/` (including `components/three/`), `services/`, `context/`, `hooks/`, and `utils/`. An Axios interceptor attaches `Authorization: Bearer <access>` and transparently refreshes expired access tokens once via `/api/auth/token/refresh`, redirecting to `/login` on expired/blacklisted refresh tokens.
- **Backend (`backend/apps/`):** Thin DRF `APIView` classes delegate exclusively to service modules (`users/services.py`, `projects/services.py`, `tasks/services.py`, `dashboard/services.py`), which invoke `authorize()` in `apps/authorization/policy_engine.py` before executing ORM mutations.
- **Error Handling & Logging (`apps/core/`):** Centralized `custom_exception_handler` returns uniform `{ success, message, errors }` envelopes for `400/401/403/404/405/409/422/500`, logging DB/unhandled exceptions internally as structured JSON (`StructuredConsoleFormatter`) without ever returning stack traces or SQL errors to clients.

```mermaid
flowchart LR
  Client["React SPA + Three.js"] -->|"Bearer JWT"| API["Django 5 + DRF Views"]
  API --> Services["Service Layer"]
  Services -->|"authorize(user, action, resource)"| PBAC["apps/authorization"]
  Services -->|"Django ORM"| MySQL["MySQL 8 (utf8mb4)"]
```

---

## Database Schema

Four core domain tables (plus Django/SimpleJWT system tables):

| Table | Key Columns | Constraints & Meaningful Indexes |
|---|---|---|
| **`users`** | `id`, `name`, `email`, `password`, `is_active`, `is_staff`, `created_at`, `updated_at` | `UNIQUE(email)`, indexed `email`; custom `AbstractBaseUser` with email login and **no roles/groups** |
| **`projects`** | `id`, `name`, `description`, `owner_id`, `created_at`, `updated_at` | `owner_id` FK → `users.id` (`CASCADE`, indexed) |
| **`project_members`** | `id`, `project_id`, `user_id`, `joined_at` | `UNIQUE(project_id, user_id)` (`uq_project_member_project_user`); both FKs `CASCADE` and indexed |
| **`tasks`** | `id`, `project_id`, `title`, `description`, `created_by_id`, `assignee_id`, `priority`, `status`, `due_date`, `created_at`, `updated_at` | `project_id` FK (`CASCADE`, indexed); `assignee_id` FK (`SET_NULL`, nullable, indexed); `created_by_id` FK (`CASCADE`); `priority` (`Low`/`Medium`/`High`, indexed) + `chk_task_priority_valid`; `status` (`Todo`/`In Progress`/`Completed`, indexed) + `chk_task_status_valid` |

---

## PBAC Implementation

### Why PBAC Instead of RBAC?
Role-Based Access Control (RBAC) binds permissions to static global or per-project roles (`Admin`, `Editor`, `Viewer`). In collaborative project workflows, permissions depend directly on **resource attributes and relationships**—such as whether a user created *this specific task*, is currently *assigned to it*, whether the task is still in `Todo` state, or whether required fields are populated before completion. Policy-Based Access Control (PBAC) evaluates explicit predicates against `(user, action, resource)` without introducing role tables, group fields, or permission drift.

### How `authorize(user, action, resource)` Works
Located in `backend/apps/authorization/`:
- `policy_engine.py`: Defines `PolicyAction` enum, `_POLICY_REGISTRY`, `evaluate_policy()`, and the central `authorize(user, action, resource, *, enforce=True)` function. Unknown actions fail closed (`UnknownPolicyActionError`), and unauthenticated users are denied immediately.
- `project_policies.py`: Project and membership evaluators (`can_view_project`, `can_update_project`, `can_delete_project`, `can_manage_project_members`).
- `task_policies.py`: Task evaluators (`can_create_task`, `can_update_task`, `can_delete_task`, `can_complete_task`).
- `authorization_errors.py`: Defines `AuthorizationDeniedError` (HTTP `403`) and `TaskCompletionPolicyError` (HTTP `422`).

### Policy Decision Matrix

| # | Action | Resource | Rule | Denial Outcome |
|---|---|---|---|---|
| 1 | `project:view` | `Project` | `user` is a `ProjectMember` of `project` | `404` in detail/list endpoints (hides existence); `False`/`403` from engine |
| 2 | `project:update` | `Project` | `user.id == project.owner_id` | `403 Forbidden` (non-owner member) / `404` (non-member) |
| 3 | `project:delete` | `Project` | `user.id == project.owner_id` | `403 Forbidden` (non-owner member) / `404` (non-member) |
| 4 | `task:create` | `Project` | `user` is a `ProjectMember` of `project` | `404` (non-member) / `403` from engine |
| 5 | `task:update` | `Task` | `user.id == task.created_by_id` OR `user.id == task.assignee_id` | `403 Forbidden` (unrelated member) / `404` (non-member) |
| 6 | `task:delete` | `Task` | `task.status == "Todo"` AND `user.id == task.project.owner_id` | `403 Forbidden` |
| 7 | `task:complete` | `Task` | `task.assignee` is set AND non-empty `title` AND non-empty `description` | `422 Unprocessable Entity` with field-level message |
| 8 | `project:manage_members` | `Project` | `user.id == project.owner_id` | `403 Forbidden` (non-owner member) / `404` (non-member) |

---

## Installation (Local Development)

### 1. Clone the Repository
```bash
git clone https://github.com/Surya8772/Project-Management-Platform-ARTH.git
cd Project-Management-Platform-ARTH
```

### 2. Create the MySQL 8 Database & User
```sql
CREATE DATABASE IF NOT EXISTS arth_pm
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'arth_user'@'localhost' IDENTIFIED BY 'YourStrongPass123';
CREATE USER IF NOT EXISTS 'arth_user'@'127.0.0.1' IDENTIFIED BY 'YourStrongPass123';

GRANT ALL PRIVILEGES ON arth_pm.* TO 'arth_user'@'localhost';
GRANT ALL PRIVILEGES ON arth_pm.* TO 'arth_user'@'127.0.0.1';
FLUSH PRIVILEGES;
```

### 3. Configure & Run Backend
```bash
cd backend
python -m venv venv
# Windows PowerShell: .\venv\Scripts\Activate.ps1
# macOS/Linux:        source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # Edit SECRET_KEY and DB_PASSWORD to match MySQL
python manage.py migrate
python manage.py runserver
```

### 4. Configure & Run Frontend
```bash
cd ../frontend
cp .env.example .env   # Uses VITE_API_BASE_URL=http://127.0.0.1:8000/api
npm install
npm run dev
```

Local URLs:
- Frontend App: `http://localhost:5173`
- Backend API: `http://127.0.0.1:8000/api`
- Swagger UI: `http://127.0.0.1:8000/api/docs/`
- ReDoc UI: `http://127.0.0.1:8000/api/redoc/`

---

## Docker Instructions & URLs

Run the entire 3-service stack (`db` MySQL 8, `backend` Gunicorn, `frontend` Nginx) with persistent storage:

```bash
cp .env.example .env
# Edit .env to set SECRET_KEY, DB_PASSWORD, and MYSQL_ROOT_PASSWORD
docker compose up --build
```

- **Frontend (Nginx SPA):** `http://localhost:3000`
- **Backend API Base:** `http://localhost:8000/api`
- **Swagger UI:** `http://localhost:8000/api/docs/`
- **ReDoc:** `http://localhost:8000/api/redoc/`
- **MySQL Host Port:** `3307` (mapped to container `3306`, persisted in named volume `arth_mysql_data`)

To stop without losing data and restart later:
```bash
docker compose down
docker compose up
```

---

## API Documentation

Interactive OpenAPI 3.0 documentation is served by `drf-spectacular`:
- **Swagger UI:** `/api/docs/`
- **ReDoc:** `/api/redoc/`
- **OpenAPI Schema JSON/YAML:** `/api/schema/`
- **Postman Collection:** `docs/postman_collection.json` (exported in Phase 16)

### Standard Response Envelope
- **Success:** `{ "success": true, "message": "...", "data": ... }`
- **Error:** `{ "success": false, "message": "...", "errors": { ... } }`

### Endpoint Overview

| Group | Method & Path | Auth | Description |
|---|---|---|---|
| **Auth** | `POST /api/auth/register` | Public | Register account (`409` on duplicate email) |
| **Auth** | `POST /api/auth/login` | Public | Verify credentials and issue JWT `access` + `refresh` |
| **Auth** | `POST /api/auth/token/refresh` | Public | Exchange valid refresh token for new access token |
| **Auth** | `POST /api/auth/logout` | Bearer | Blacklist refresh token server-side |
| **Auth** | `GET /api/auth/me` | Bearer | Return authenticated user profile |
| **Projects** | `POST \| GET /api/projects` | Bearer | Create project (auto owner member) / list member projects |
| **Projects** | `GET \| PUT \| DELETE /api/projects/{id}` | Bearer | Retrieve (`404` non-member), update/delete (owner only) |
| **Members** | `POST \| GET /api/projects/{id}/members` | Bearer | List members or add member by `user_id`/`email` (owner) |
| **Members** | `DELETE /api/projects/{id}/members/{user_id}` | Bearer | Remove member & unassign their tasks (owner; owner protected) |
| **Tasks** | `POST \| GET /api/projects/{id}/tasks` | Bearer | Create task (`Todo`, member only) / list project tasks |
| **Tasks** | `GET \| PUT \| PATCH \| DELETE /api/tasks/{id}` | Bearer | Detail, update (creator/assignee + `422` completion check), delete (`Todo` + owner) |
| **Tasks** | `GET /api/tasks` | Bearer | Scoped search (`search`, `status`, `priority`, `project_id`, `page`, `limit`) |
| **Dashboard** | `GET /api/dashboard/stats` | Bearer | User-scoped `total_projects`, `active_projects`, `total_tasks`, `completed_tasks`, `pending_tasks` |

---

## Environment Variables

### Root (`.env.example` for Docker Compose)
| Variable | Purpose | Default / Example |
|---|---|---|
| `ENVIRONMENT` | Django settings mode (`dev`, `prod`, `test`) | `prod` |
| `SECRET_KEY` | Django & JWT signing secret | *(required in prod)* |
| `DEBUG` | Django debug flag | `False` |
| `ALLOWED_HOSTS` | Comma-separated allowed hostnames | `localhost,127.0.0.1,backend` |
| `DB_NAME` / `DB_USER` / `DB_PASSWORD` / `MYSQL_ROOT_PASSWORD` | MySQL 8 database & credentials | `arth_pm` / `arth_user` |
| `DB_PORT` | MySQL container port | `3306` |
| `JWT_ACCESS_TOKEN_MINUTES` | Short-lived access token lifetime | `20` |
| `JWT_REFRESH_TOKEN_DAYS` | Refresh token lifetime | `7` |
| `CORS_ALLOWED_ORIGINS` | Allowed frontend origins | `http://localhost:3000,http://localhost:5173` |
| `VITE_API_BASE_URL` | Frontend build-time API URL | `http://localhost:8000/api` |
| `LOG_LEVEL` | Console structured logger threshold | `INFO` |

### Backend (`backend/.env.example`) & Frontend (`frontend/.env.example`)
- Backend uses the same `ENVIRONMENT`, `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`, `DB_*`, `JWT_*`, `CORS_ALLOWED_ORIGINS`, and `LOG_LEVEL` keys.
- Frontend exposes **only** `VITE_API_BASE_URL` (no secrets).

---

## Testing Instructions

### Automated Backend Test Suite (`pytest-django`)
```bash
cd backend
.\venv\Scripts\pytest.exe -v
```
Runs 35 tests across:
- `tests/test_auth.py` — Registration, Argon2 hashing, `409` duplicate email, JWT claim verification, `401` missing/invalid/expired tokens, token refresh & logout blacklisting.
- `tests/test_pbac_policies.py` — Full 19-case PBAC allow/deny matrix.
- `tests/test_projects.py` — Project CRUD, membership management, task unassignment, cascade delete.
- `tests/test_tasks.py` — Task CRUD, assignee validation, `422` completion policy, search/filter/pagination & zero leakage.
- `tests/test_dashboard_and_e2e.py` — Dashboard scoping and full User A / User B collaborative lifecycle.

*(To run `pytest` against MySQL instead of in-memory SQLite, set `TEST_USE_MYSQL=true` and grant `test_*` DB privileges to `DB_USER`.)*

### Frontend Production Build & Manual QA
```bash
cd frontend
npm run build
```
Follow [docs/manual_qa_checklist.md](docs/manual_qa_checklist.md) for browser end-to-end verification.

---

## Assumptions & Trade-offs

1. **Auto Owner Membership:** Creating a project atomically creates a `ProjectMember` row for the owner inside `@transaction.atomic`, keeping membership queries uniform without special-casing ownership in list filters.
2. **Owner Protection & Task Unassignment:** Only the project owner can add or remove members, and the owner can never be removed. Removing a member sets `assignee = NULL` on all tasks assigned to them inside that project so historical work is preserved rather than deleted.
3. **Cascade Project Deletion:** Deleting a project cascades (`on_delete=CASCADE`) to its `ProjectMember` records and `Task` records.
4. **Task Completion Criteria:** Transitioning a task to `Completed` requires a non-null project-member `assignee`, a non-empty `title`, and a non-empty `description`. Violations return HTTP `422` with a clear validation message and abort atomically.
5. **Active Projects & Pending Tasks Definitions:** `active_projects` counts visible projects having at least one task whose status is not `Completed`. `pending_tasks` counts tasks across visible projects whose status is not `Completed`.
6. **404 vs 403 Visibility Semantics:** Non-members requesting a project or task detail/action receive `404 Not Found` so resource IDs cannot be enumerated. Authenticated project members attempting a denied action (e.g., updating a project or deleting a `Todo` task as a non-owner) receive `403 Forbidden`.
7. **JWT Storage Trade-off (`localStorage` vs `HttpOnly` Cookie):** Access and refresh tokens are stored in `localStorage` with a short access lifetime (`20` min) and server-side refresh blacklisting on logout. This simplifies decoupled SPA/CORS integration across `:3000` / `:5173` and `:8000` and supports explicit `Authorization: Bearer` headers, at the trade-off of XSS exposure compared to `HttpOnly` cookies (mitigated by strict React escaping, short token TTL, and logout blacklisting).
8. **3D Visualization Fallback:** Interactive Three.js / React Three Fiber models enhance dashboard and project topology comprehension while remaining wrapped in a WebGL capability check and `CanvasErrorBoundary` so headless or non-WebGL browsers render a clean summary without crashing.
