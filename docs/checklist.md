# ARTH Project Management Platform — Requirement Checklist & Development Plan

> **Phase:** 1 — Requirement Analysis & Planning  
> **Status Legend:** `Pending` | `In Progress` | `Completed`

---

## 1. Confirmed Development Order

1. **Planning (`docs/checklist.md`)** — *Completed (Phase 1)*
2. **init** — Project folder structure, backend & frontend scaffolding, `.gitignore`, `git init` — *Completed (Phase 2)*
3. **DB setup** — MySQL 8 (`utf8mb4`) configuration via environment variables — *Completed (Phase 3)*
4. **models** — 4 core tables (`User`, `Project`, `ProjectMember`, `Task`) with constraints, indexes, and migrations — *Completed (Phase 3)*
5. **auth** — Custom `AbstractBaseUser` email login, Argon2 hashing, SimpleJWT + token blacklist, `/api/auth/*` — *Completed (Phase 4)*
6. **PBAC** — Centralized `authorization/` module (`authorize(user, action, resource)`) with 7+ policies & policy tests; **no RBAC** — *Completed (Phase 5)*
7. **project APIs** — Project CRUD, owner auto-membership in transaction, membership-scoped listing & details — *Completed (Phase 6)*
8. **membership APIs** — Owner-only add/remove members, owner non-removable, unassign tasks on removal — *Completed (Phase 6)*
9. **task APIs** — Task CRUD, assignee validation, completion policy, global search, filters & pagination — *Completed (Phase 7)*
10. **API testing** — Consistent response envelope, centralized `EXCEPTION_HANDLER`, structured logging, `drf-spectacular` (`/api/docs/`, `/api/redoc/`) — *Completed (Phase 8)*
11. **React frontend** — Vite + React + Tailwind + React Router + Axios interceptors, `unslop` UI integration, interactive 3D modeling where informative — *Completed (Phase 9)*
12. **dashboard integration** — User-scoped `GET /api/dashboard/stats` & dashboard UI integration — *Completed (Phase 10)*
13. **Environment & Docker** — `.env` / `.env.example`, multi-stage Dockerfiles, `entrypoint.sh`, 3-service `docker-compose.yml` — *Completed (Phases 11–12)*
14. **automated tests** — `pytest` + `pytest-django` API, PBAC matrix, and User A/User B E2E workflow tests + manual frontend checklist — *Completed (Phase 13)*
15. **docs** — Incremental git hygiene, comprehensive `README.md`, `docs/architecture.md`, Postman collection export — *Completed (Phase 15; Postman export in Phase 16)*
16. **final submission** — Fresh-clone Docker verification, functional/security/engineering checklists, submission summary (Phase 16)

---

## 2. Requirement Checklist

### A. Authentication
| ID | Requirement | Status | Target Phase |
|----|-------------|--------|--------------|
| AUTH-01 | Custom `User` model (`AbstractBaseUser`) with email login, `name`, `email` (unique, indexed), `password`, `created_at`, `updated_at` | Completed | Phase 3 |
| AUTH-02 | Argon2 (`django[argon2]`) configured as primary password hasher | Completed | Phase 4 |
| AUTH-03 | `POST /api/auth/register` — validate required fields, email format, password strength; duplicate email → `409 Conflict`; never expose password hash | Completed | Phase 4 |
| AUTH-04 | `POST /api/auth/login` — verify credentials, return short-lived `access` (15–30 min), `refresh`, and user info; JWT claims (`user_id`, `exp`, `iat`, `sub`, no sensitive data) | Completed | Phase 4 |
| AUTH-05 | `POST /api/auth/logout` — blacklist refresh token server-side via SimpleJWT `token_blacklist` | Completed | Phase 4 |
| AUTH-06 | `POST /api/auth/token/refresh` — refresh short-lived access token | Completed | Phase 4 |
| AUTH-07 | `GET /api/auth/me` — return authenticated user profile | Completed | Phase 4 |
| AUTH-08 | Reusable DRF JWT authentication class; all endpoints protected by default (`IsAuthenticated`), returning `401` on missing/invalid/expired token | Completed | Phase 4 |

### B. Project Management
| ID | Requirement | Status | Target Phase |
|----|-------------|--------|--------------|
| PROJ-01 | `Project` model: `id`, `name`, `description`, `owner` (FK `User`, indexed), `created_at`, `updated_at` | Completed | Phase 3 |
| PROJ-02 | `ProjectMember` model: `id`, `project` (FK, indexed), `user` (FK, indexed), `joined_at`, `UNIQUE(project, user)` | Completed | Phase 3 |
| PROJ-03 | `POST /api/projects` — create project and automatically add owner as `ProjectMember` in a single atomic DB transaction | Completed | Phase 6 |
| PROJ-04 | `GET /api/projects` — list only projects where the authenticated user is a `ProjectMember` (never expose other projects) | Completed | Phase 6 |
| PROJ-05 | `GET /api/projects/{id}` — retrieve project details with members and task summary (`404` for non-members to hide existence) | Completed | Phase 6 |
| PROJ-06 | `PUT /api/projects/{id}` — owner-only update (`403` for non-owner members, `404` for non-members) | Completed | Phase 6 |
| PROJ-07 | `DELETE /api/projects/{id}` — owner-only delete with `CASCADE` to memberships and tasks | Completed | Phase 6 |
| PROJ-08 | `POST /api/projects/{id}/members` — owner-only add member by `user_id` or `email`; user must exist (`404`); duplicate member → `409` | Completed | Phase 6 |
| PROJ-09 | `GET /api/projects/{id}/members` — member-accessible list of project members | Completed | Phase 6 |
| PROJ-10 | `DELETE /api/projects/{id}/members/{user_id}` — owner-only remove member; project owner can never be removed; unassign removed member's tasks in that project (`assignee = NULL`) | Completed | Phase 6 |

### C. Task Management
| ID | Requirement | Status | Target Phase |
|----|-------------|--------|--------------|
| TASK-01 | `Task` model: `id`, `project` (FK, indexed), `title`, `description`, `created_by` (FK), `assignee` (FK, nullable, indexed), `priority` (`Low`/`Medium`/`High`, indexed), `status` (`Todo`/`In Progress`/`Completed`, indexed), `due_date`, `created_at`, `updated_at` | Completed | Phase 3 |
| TASK-02 | Enforce `Status` (`Todo`, `In Progress`, `Completed`) and `Priority` (`Low`, `Medium`, `High`) via Django `TextChoices` + DB-level `CheckConstraint`s | Completed | Phase 3 |
| TASK-03 | `POST /api/projects/{id}/tasks` — project member only; default status `Todo`; `created_by = request.user`; validate priority & ensure assignee (if provided) is a member of the project | Completed | Phase 7 |
| TASK-04 | `GET /api/projects/{id}/tasks` — list tasks in project (member-only) | Completed | Phase 7 |
| TASK-05 | `GET /api/tasks/{id}` — retrieve task (`404` for non-members of the parent project) | Completed | Phase 7 |
| TASK-06 | `PUT/PATCH /api/tasks/{id}` — allowed for task creator OR task assignee (`403` otherwise); validate assignee is project member; enforce completion policy (`assignee` non-null + non-empty `title` & `description`) with clear `400`/`422` when moving to `Completed` | Completed | Phase 7 |
| TASK-07 | `DELETE /api/tasks/{id}` — allowed ONLY when `task.status == Todo` AND `user == project.owner` | Completed | Phase 7 |
| TASK-08 | `GET /api/tasks?search=&status=&priority=&project_id=&page=&limit=` — combined filters, search on `title` + `description`, strictly scoped to user's projects, paginated (`tasks`, `current_page`, `page_size`, `total_records`, `total_pages`), validated query params | Completed | Phase 7 |
| TASK-09 | `GET /api/dashboard/stats` — user-scoped `total_projects`, `active_projects` (projects with ≥ 1 task ≠ `Completed`), `total_tasks`, `completed_tasks`, `pending_tasks` (tasks ≠ `Completed`) via efficient aggregates | Completed | Phase 10 |

### D. Authorization (Centralized PBAC — Zero RBAC)
| ID | Requirement | Status | Target Phase |
|----|-------------|--------|--------------|
| PBAC-01 | No roles, groups, or role fields anywhere in models, serializers, views, or frontend | Completed | Phase 5 |
| PBAC-02 | `apps/authorization/` module with `policy_engine.py`, `project_policies.py`, `task_policies.py`, `authorization_errors.py`, and action constants/enums | Completed | Phase 5 |
| PBAC-03 | Central `authorize(user, action, resource)` invoked from service layer only (never scattered inline checks in views/serializers) | Completed | Phase 5 |
| PBAC-04 | Policy 1 (`project:view`): `user` is a member of the project | Completed | Phase 5 |
| PBAC-05 | Policy 2 (`project:update`): `user` is the project owner | Completed | Phase 5 |
| PBAC-06 | Policy 3 (`project:delete`): `user` is the project owner | Completed | Phase 5 |
| PBAC-07 | Policy 4 (`project:manage_members`): `user` is the project owner | Completed | Phase 5 |
| PBAC-08 | Policy 5 (`task:create`): `user` is a member of the project | Completed | Phase 5 |
| PBAC-09 | Policy 6 (`task:update`): `user` is the task creator OR the task assignee | Completed | Phase 5 |
| PBAC-10 | Policy 7 (`task:delete`): `task.status == Todo` AND `user` is the project owner | Completed | Phase 5 |
| PBAC-11 | Policy 8 (`task:complete`): task has an `assignee` AND non-empty `title` + `description` (clear `400`/`422` validation failure) | Completed | Phase 5 |
| PBAC-12 | Complete PBAC unit test matrix (all Allow & Deny scenarios) | Completed | Phase 5 & 13 |

### E. Frontend (React + Vite + Tailwind + `unslop` + 3D Modeling)
| ID | Requirement | Status | Target Phase |
|----|-------------|--------|--------------|
| FE-01 | Integrate `https://github.com/heydamir/unslop.git` design system audit & 9-pass refinement rules (4px grid, single neutral ramp + disciplined accent, Lucide line icons, crisp copy, tabular numbers, clean layout/details/motion) | Completed | Phase 2 & 9 |
| FE-02 | Integrate informative 3D modeling (e.g., Three.js / React Three Fiber interactive 3D project & task status/priority spatial visualizer on Dashboard / Project Detail) with clean fallback & disciplined `unslop` styling | Completed | Phase 9 |
| FE-03 | App layout: top navbar + sidebar (`Dashboard`, `Projects`, `My Tasks`, `Logout`) + responsive design | Completed | Phase 9 |
| FE-04 | Auth pages: `Register` (`name`, `email`, `password`, `confirm`) & `Login`, `AuthContext`, `ProtectedRoute`, Axios interceptor for JWT attachment & automatic token refresh on `401` | Completed | Phase 9 |
| FE-05 | `Dashboard` page: 5 stat cards, recent projects, recent tasks, loading/empty/error states | Completed | Phase 9 & 10 |
| FE-06 | `Projects` list page: name, description, owner, member count, task count, created date, create-project modal | Completed | Phase 9 |
| FE-07 | `Project Detail` page: members list, tasks list, create-task form, owner-only controls (`Edit`, `Delete`, `Add/Remove Member`) visible only to owner | Completed | Phase 9 |
| FE-08 | `My Tasks` / global tasks page: table/cards, combined status/priority/project filters, search box, pagination | Completed | Phase 9 |
| FE-09 | `Task Detail` page: creator, assignee, priority, status, due date, timestamps, edit form, status dropdown (`Todo`, `In Progress`, `Completed`) updating UI only after `200` response and surfacing backend validation messages | Completed | Phase 9 |
| FE-10 | Full client-side form validation, loading skeletons/spinners, empty states, and user-friendly error banners (auth, network, server, validation) | Completed | Phase 9 |

### F. Engineering, DevOps, Testing & Documentation
| ID | Requirement | Status | Target Phase |
|----|-------------|--------|--------------|
| ENG-01 | Requirement analysis & checklist documented (`docs/checklist.md`) | Completed | Phase 1 |
| ENG-02 | Modular directory structure (`backend/config`, `backend/apps/*`, `frontend/src/*`, `docs/`) + `.gitignore` + `git init` | Completed | Phase 2 |
| ENG-03 | Standard API response envelope (`success`, `message`, `data`/`errors`) + centralized DRF `EXCEPTION_HANDLER` (400/401/403/404/409/422/500) | Completed | Phase 8 |
| ENG-04 | Structured console Django `LOGGING`; never leak stack traces, DB errors, or secrets to clients | Completed | Phase 8 |
| ENG-05 | `drf-spectacular` Swagger (`/api/docs/`) and ReDoc (`/api/redoc/`) covering all endpoints, auth, and schemas | Completed | Phase 8 |
| ENG-06 | Environment config split via env vars (`backend/.env.example`, `frontend/.env.example`, never commit `.env`) | Completed | Phase 11 |
| ENG-07 | `backend/Dockerfile`, `backend/entrypoint.sh`, `frontend/Dockerfile` (multi-stage + nginx), `docker-compose.yml` (`db` MySQL 8 with healthcheck & named volume, `backend`, `frontend`) | Completed | Phase 12 |
| ENG-08 | `pytest` + `pytest-django` test suites: Auth, Projects, Members, Tasks, Search/Pagination, PBAC matrix, Dashboard scoping, User A/B E2E workflow | Completed | Phase 13 |
| ENG-09 | Manual frontend test checklist & incremental clean git commits | Completed | Phases 13–14 |
| ENG-10 | `README.md` (with PBAC section, setup, Docker, env vars, testing, Assumptions & Trade-offs), `docs/architecture.md`, `docs/postman_collection.json` | Completed | Phases 15–16 |
| ENG-11 | Fresh-clone end-to-end Docker verification & final submission checklist | Pending | Phase 16 |

---

## 3. Key Resolved Design Decisions (Baseline for Implementation)

- **Membership & Ownership:** Project creator is auto-added as `ProjectMember` atomically. Only the project owner can add/remove members; the owner cannot be removed.
- **Unassignment on Removal:** Removing a `ProjectMember` sets `assignee = NULL` on their tasks within that project.
- **Cascade Delete:** Deleting a project cascades (`on_delete=CASCADE`) to its `ProjectMember` records and `Task` records.
- **Task Completion Rule:** Moving a task to `Completed` requires a non-null `assignee`, non-empty `title`, and non-empty `description`.
- **Visibility & Status Codes:** Return `404` when a non-member requests project/task detail (hides existence); return `403` when a known resource's action is denied (e.g., member trying to update/delete a project or unrelated user updating a task).
- **Token Storage & Logout:** Short-lived JWT access tokens (15–30 min) + server-side SimpleJWT refresh token blacklisting on logout + client-side storage clearing (`localStorage` vs `HttpOnly` cookie trade-off documented in `README.md`).
- **UI & 3D Integration:** UI follows `heydamir/unslop` precision design passes and includes an informative interactive 3D project/task topology visualization where helpful, strictly respecting project-membership data boundaries.
