# ARTH Project Management Platform — Architecture

## 1. System Overview

ARTH follows a strict three-tier architecture with thin HTTP views, service-layer business orchestration, centralized Policy-Based Access Control (PBAC), and a `heydamir/unslop`-grounded React + Three.js frontend.

```mermaid
flowchart LR
  User["Browser (React + Vite + Tailwind + R3F 3D)"]
  Nginx["Nginx SPA + /api Proxy (:3000)"]
  DRF["Django 5 + DRF + Gunicorn (:8000)"]
  PBAC["apps/authorization (authorize)"]
  MySQL["MySQL 8.0 utf8mb4 (:3306 / :3307)"]

  User -->|"HTTP/JSON + Bearer JWT"| Nginx
  User -->|"Direct API or Swagger /api/docs/"| DRF
  Nginx -->|"/api/*"| DRF
  DRF -->|"Services call"| PBAC
  DRF -->|"Django ORM"| MySQL
```

---

## 2. Backend Layering (`backend/`)

- **`config/`**: Environment-split settings (`__init__.py`, `base.py`, `dev.py`, `prod.py`, `test.py`), WSGI/ASGI entrypoints, and root URL routing (`urls.py`).
- **`apps/core/`**: Cross-cutting primitives:
  - `responses.py`: Standard `{ success, message, data }` / `{ success, message, errors }` JSON envelopes.
  - `exceptions.py`: Centralized `custom_exception_handler` mapping domain, auth, PBAC, validation, DB, and unexpected errors cleanly without leaking SQL or stack traces.
  - `pagination.py`: Validated `page`/`limit` slicing returning `items`, `current_page`, `page_size`, `total_records`, `total_pages`.
  - `logging.py`: `StructuredConsoleFormatter` emitting single-line JSON logs.
  - `schema.py`: `BearerJWTAuthenticationScheme` (`bearerAuth`) and OpenAPI envelope helpers for `drf-spectacular`.
- **`apps/authorization/`**: Centralized PBAC policy engine (zero RBAC). Views and serializers never perform inline permission checks.
- **`apps/users/`**: Custom email-authenticated `User(AbstractBaseUser)`, Argon2 password hashing, SimpleJWT `BearerJWTAuthentication`, token refresh, and refresh-token blacklisting on logout.
- **`apps/projects/`**: `Project` and `ProjectMember` models, atomic owner-membership creation, membership management, and task unassignment on member removal.
- **`apps/tasks/`**: `Task` model with `TextChoices` + DB `CheckConstraint`s, project-scoped creation/listing, completion policy enforcement, and global search/filter pagination.
- **`apps/dashboard/`**: User-scoped aggregate statistics (`GET /api/dashboard/stats`).

---

## 3. Authentication & Token Refresh Flow

```mermaid
sequenceDiagram
  participant C as React Client (Axios)
  participant A as Django Auth API
  participant DB as MySQL (users + token_blacklist)

  C->>A: POST /api/auth/login (email, password)
  A->>DB: Verify Argon2 password hash
  A-->>C: 200 { access (20m), refresh (7d), user }
  C->>A: GET /api/projects (Authorization: Bearer access)
  alt Access token valid
    A-->>C: 200 { success: true, data: [...] }
  else Access token expired (401)
    C->>A: POST /api/auth/token/refresh { refresh }
    A->>DB: Verify refresh not blacklisted
    A-->>C: 200 { access }
    C->>A: Retry original request with new access token
  end
  C->>A: POST /api/auth/logout { refresh }
  A->>DB: Blacklist refresh token
  A-->>C: 200 Logged out
```

---

## 4. Centralized PBAC Flow

Every resource-mutating or protected read operation enters a service function that resolves the target record and delegates authorization to `authorize(user, action, resource)`:

```mermaid
flowchart TD
  Req["DRF View (IsAuthenticated)"] --> Svc["Service Function"]
  Svc --> Vis{"authorize project:view (enforce=False)"}
  Vis -->|"False"| NotFound["Raise 404 NotFound (hide existence)"]
  Vis -->|"True"| Act["authorize(user, PolicyAction, resource)"]
  Act --> Reg["Lookup evaluator in _POLICY_REGISTRY"]
  Reg -->|"Allowed"| ORM["Execute atomic ORM transaction"]
  Reg -->|"Denied: task:complete"| V422["Raise TaskCompletionPolicyError (422)"]
  Reg -->|"Denied: other actions"| F403["Raise AuthorizationDeniedError (403)"]
```

---

## 5. Frontend Architecture (`frontend/src/`)

- **Design System (`heydamir/unslop`):** Light graphite neutral ramp (`#fafafa` canvas, `#ffffff` cards, `#f4f4f5` raised inputs, 8% `#171717` hairlines), 4px spatial scale, `Inter` + `JetBrains Mono` (`tabular-nums`), sentence-case labels, 1.5-stroke Lucide icons, and `cubic-bezier(0.22, 1, 0.36, 1)` transitions.
- **3D Spatial Modeling (`components/three/`):**
  - `WorkspaceTopology3D`: Interactive 3D project column view on `/dashboard` encoding `Todo`, `In Progress`, and `Completed` task counts.
  - `ProjectTasks3D`: Interactive 3D workflow lane matrix on `/projects/:id` encoding priority via block elevation.
  - `AuthArchitectural3D`: Quiet architectural geometry on auth screens.
  - Wrapped in `CanvasErrorBoundary` + `isWebGLAvailable()` for graceful fallback on headless/non-WebGL devices.
- **Drag-and-Drop Project Quick Add:** Native HTML5 drag-and-drop on `/projects` supporting starter blueprint cards and `.json`/`.md`/`.txt` spec files.
