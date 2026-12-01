# Manual Frontend QA Checklist

Verify each flow in a live browser (`http://localhost:5173` locally or `http://localhost:3000` via Docker) with the backend running.

## 1. Authentication & Protected Routes
- [ ] Visiting `/dashboard`, `/projects`, or `/tasks` while logged out redirects to `/login`.
- [ ] **Register (`/register`)**: submitting blank fields, invalid email, short password (< 8 chars), or mismatched confirm password shows inline error banner without hitting the API.
- [ ] **Register (`/register`)**: registering an already-used email surfaces the `409` duplicate email message cleanly.
- [ ] **Register (`/register`)**: valid registration redirects to `/login` with a confirmation notice.
- [ ] **Login (`/login`)**: wrong password shows `Invalid email or password.` without crashing or clearing email.
- [ ] **Login (`/login`)**: valid login lands on `/dashboard` and loads user profile in header/sidebar.
- [ ] **Token Refresh**: when the short-lived access token expires (or is manually removed/replaced while a valid refresh token remains), an API call silently refreshes via `/api/auth/token/refresh` and succeeds; if the refresh token is invalid/blacklisted, the user is redirected to `/login`.
- [ ] **Logout**: clicking **Logout** in the sidebar calls `POST /api/auth/logout`, clears `localStorage` tokens, and redirects to `/login`.

## 2. Dashboard & 3D Workspace Topology (`/dashboard`)
- [ ] All 5 stat cards render (`Total projects`, `Active projects`, `Total tasks`, `Completed tasks`, `Pending tasks`) with tabular numbers matching backend `/api/dashboard/stats`.
- [ ] Interactive **Workspace 3D topology** renders project columns stacked by `Todo` / `In Progress` / `Completed`; dragging orbits the camera, hovering displays tooltip counts, and clicking a column navigates to `/projects/:id`.
- [ ] Empty state renders cleanly for a brand-new user with 0 projects/tasks.

## 3. Projects & Drag-and-Drop Creation (`/projects`)
- [ ] Create Project modal validates non-empty project name and appends newly created project to the grid.
- [ ] Dragging a starter blueprint chip (`Core API Service`, `Frontend Release`, `Security & QA Audit`) into the quick-add dropzone creates the project immediately.
- [ ] Dropping a `.json` or `.md`/`.txt` file onto the quick-add dropzone creates a project; dropping inside the Create Project modal prefills `name` and `description`.
- [ ] Project cards accurately display `name`, `description`, `owner`, `member_count`, `task_count`, and `created_at`.

## 4. Project Detail, Members & Owner-Only Controls (`/projects/:id`)
- [ ] Project owner sees **Edit project**, **Delete**, **Add member**, and **Remove** member buttons.
- [ ] Invited non-owner member views the same project and does **not** see owner-only controls, while still able to click **New task**.
- [ ] Adding a non-existent user surfaces `404`; adding an existing member surfaces `409`.
- [ ] Removing a member prompts confirmation and unassigns their tasks in that project.
- [ ] **3D task workflow matrix** renders task blocks across `Todo`, `In Progress`, and `Completed` lanes with height proportional to priority; clicking a block opens `/tasks/:id`.

## 5. Global Tasks, Search, Filters & Pagination (`/tasks`)
- [ ] Search input filters by `title` and `description`.
- [ ] Combining `status`, `priority`, `project_id`, and `search` updates the table and pagination counts accurately.
- [ ] `Previous` and `Next` pagination controls navigate pages cleanly; **Reset** clears all filters.

## 6. Task Detail & Completion Policy (`/tasks/:id`)
- [ ] Quick status dropdown and Edit form update the UI **only after** a `200` backend response.
- [ ] Attempting to change status to `Completed` when `assignee` is `Unassigned` or `description` is empty keeps the old status and displays the backend `422` validation banner.
- [ ] Project owner sees **Delete** only when task status is `Todo`; deleting redirects back to `/projects/:id`.
- [ ] Responsive check: sidebar collapses cleanly into a mobile drawer below `lg` breakpoint (`< 1024px`) with no horizontal overflow.
