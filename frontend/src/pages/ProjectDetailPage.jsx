import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckSquare,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { EmptyState } from "../components/EmptyState";
import { ErrorBanner } from "../components/ErrorBanner";
import { LoadingSkeleton } from "../components/LoadingSkeleton";
import { Modal } from "../components/Modal";
import { PriorityTag, StatusBadge } from "../components/StatusBadge";
import { ProjectTasks3D } from "../components/three/ProjectTasks3D";
import { useAuth } from "../hooks/useAuth";
import { projectService } from "../services/projectService";
import { taskService } from "../services/taskService";
import {
  PRIORITY_OPTIONS,
  extractApiError,
  formatDate,
} from "../utils/formatters";

export function ProjectDetailPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  // Edit project modal
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editError, setEditError] = useState("");
  const [savingProject, setSavingProject] = useState(false);

  // Add member modal
  const [memberOpen, setMemberOpen] = useState(false);
  const [memberMode, setMemberMode] = useState("email");
  const [memberValue, setMemberValue] = useState("");
  const [memberError, setMemberError] = useState("");
  const [addingMember, setAddingMember] = useState(false);

  // Create task modal
  const [taskOpen, setTaskOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskPriority, setTaskPriority] = useState("Medium");
  const [taskAssigneeId, setTaskAssigneeId] = useState("");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [taskError, setTaskError] = useState("");
  const [creatingTask, setCreatingTask] = useState(false);

  const loadProjectData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [proj, taskList] = await Promise.all([
        projectService.getProject(projectId),
        taskService.listProjectTasks(projectId),
      ]);
      setProject(proj);
      setTasks(taskList || []);
    } catch (err) {
      setError(extractApiError(err, "Project not found or inaccessible."));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadProjectData();
  }, [loadProjectData]);

  const isOwner = Boolean(project && user && project.owner?.id === user.id);

  function openEditModal() {
    setEditName(project.name);
    setEditDescription(project.description || "");
    setEditError("");
    setEditOpen(true);
  }

  async function handleUpdateProject(e) {
    e.preventDefault();
    setEditError("");
    if (!editName.trim()) {
      setEditError("Project name cannot be blank.");
      return;
    }

    setSavingProject(true);
    try {
      const updated = await projectService.updateProject(project.id, {
        name: editName.trim(),
        description: editDescription.trim(),
      });
      setProject(updated);
      setEditOpen(false);
    } catch (err) {
      setEditError(extractApiError(err, "Unable to update project."));
    } finally {
      setSavingProject(false);
    }
  }

  async function handleDeleteProject() {
    if (!window.confirm(`Delete "${project.name}" and all its tasks and memberships?`)) {
      return;
    }
    setActionError("");
    try {
      await projectService.deleteProject(project.id);
      navigate("/projects", { replace: true });
    } catch (err) {
      setActionError(extractApiError(err, "Unable to delete project."));
    }
  }

  async function handleAddMember(e) {
    e.preventDefault();
    setMemberError("");
    const trimmed = memberValue.trim();
    if (!trimmed) {
      setMemberError(memberMode === "email" ? "Email address is required." : "User ID is required.");
      return;
    }

    const payload =
      memberMode === "email"
        ? { email: trimmed }
        : { user_id: Number(trimmed) };

    if (memberMode === "user_id" && (!Number.isInteger(payload.user_id) || payload.user_id < 1)) {
      setMemberError("Enter a valid positive user ID.");
      return;
    }

    setAddingMember(true);
    try {
      await projectService.addMember(project.id, payload);
      setMemberValue("");
      setMemberOpen(false);
      await loadProjectData();
    } catch (err) {
      setMemberError(extractApiError(err, "Unable to add member."));
    } finally {
      setAddingMember(false);
    }
  }

  async function handleRemoveMember(member) {
    if (
      !window.confirm(
        `Remove ${member.name} from this project? Their assigned tasks in this project will become unassigned.`
      )
    ) {
      return;
    }
    setActionError("");
    try {
      await projectService.removeMember(project.id, member.user_id);
      await loadProjectData();
    } catch (err) {
      setActionError(extractApiError(err, "Unable to remove member."));
    }
  }

  async function handleCreateTask(e) {
    e.preventDefault();
    setTaskError("");
    if (!taskTitle.trim()) {
      setTaskError("Task title is required.");
      return;
    }

    setCreatingTask(true);
    try {
      const payload = {
        title: taskTitle.trim(),
        description: taskDescription.trim(),
        priority: taskPriority,
        assignee_id: taskAssigneeId ? Number(taskAssigneeId) : null,
        due_date: taskDueDate || null,
      };
      await taskService.createTask(project.id, payload);
      setTaskTitle("");
      setTaskDescription("");
      setTaskPriority("Medium");
      setTaskAssigneeId("");
      setTaskDueDate("");
      setTaskOpen(false);
      await loadProjectData();
    } catch (err) {
      setTaskError(extractApiError(err, "Unable to create task."));
    } finally {
      setCreatingTask(false);
    }
  }

  if (loading) {
    return <LoadingSkeleton rows={5} />;
  }

  if (error || !project) {
    return (
      <div className="space-y-4">
        <Link
          to="/projects"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#4b5565] hover:text-[#111827]"
        >
          <ArrowLeft size={16} strokeWidth={1.5} />
          <span>Back to projects</span>
        </Link>
        <ErrorBanner message={error || "Project not found."} />
      </div>
    );
  }

  const summary = project.task_summary || { total: 0, todo: 0, in_progress: 0, completed: 0 };

  return (
    <div className="space-y-8 arth-enter">
      <div>
        <Link
          to="/projects"
          className="inline-flex items-center gap-2 text-xs font-medium text-[#6b7487] hover:text-[#111827] mb-3"
        >
          <ArrowLeft size={16} strokeWidth={1.5} />
          <span>Projects</span>
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-2xl">
            <h1 className="text-[28px] leading-[1.15] font-medium text-[#111827]">
              {project.name}
            </h1>
            <p className="mt-1 text-sm text-[#4b5565]">
              {project.description || "No description"}
            </p>
            <p className="mt-2 text-xs font-mono text-[#6b7487] tabular-nums">
              Owner: {project.owner?.name} · Created {formatDate(project.created_at)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTaskError("");
                setTaskOpen(true);
              }}
              className="h-9 px-4 rounded-lg bg-[#111827] text-white text-sm font-medium inline-flex items-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(17,24,39,0.05)] hover:bg-[#1f2937] transition-colors duration-150 ease-arth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40"
            >
              <Plus size={16} strokeWidth={1.5} />
              <span>New task</span>
            </button>

            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={openEditModal}
                  className="h-9 px-4 rounded-lg border border-[#111827]/12 bg-white text-sm font-medium text-[#111827] inline-flex items-center gap-2 hover:bg-[#eceff4] transition-colors duration-150 ease-arth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40"
                >
                  <Pencil size={16} strokeWidth={1.5} />
                  <span>Edit project</span>
                </button>
                <button
                  type="button"
                  onClick={handleDeleteProject}
                  className="h-9 px-4 rounded-lg border border-[#dc2626]/25 bg-white text-sm font-medium text-[#dc2626] inline-flex items-center gap-2 hover:bg-[#dc2626]/5 transition-colors duration-150 ease-arth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]/40"
                >
                  <Trash2 size={16} strokeWidth={1.5} />
                  <span>Delete</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {actionError && <ErrorBanner message={actionError} onDismiss={() => setActionError("")} />}

      {/* Summary strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#111827]/8 bg-white p-5 shadow-[0_1px_2px_rgba(17,24,39,0.04)]">
          <p className="text-xs text-[#6b7487]">Total tasks</p>
          <p className="mt-2 text-[28px] leading-none font-medium tabular-nums text-[#111827]">{summary.total}</p>
        </div>
        <div className="rounded-xl border border-[#111827]/8 bg-white p-5 shadow-[0_1px_2px_rgba(17,24,39,0.04)]">
          <p className="text-xs text-[#6b7487]">Todo</p>
          <p className="mt-2 text-[28px] leading-none font-medium tabular-nums text-[#111827]">{summary.todo}</p>
        </div>
        <div className="rounded-xl border border-[#111827]/8 bg-white p-5 shadow-[0_1px_2px_rgba(17,24,39,0.04)]">
          <p className="text-xs text-[#6b7487]">In Progress</p>
          <p className="mt-2 text-[28px] leading-none font-medium tabular-nums text-[#111827]">
            {summary.in_progress}
          </p>
        </div>
        <div className="rounded-xl border border-[#111827]/8 bg-white p-5 shadow-[0_1px_2px_rgba(17,24,39,0.04)]">
          <p className="text-xs text-[#6b7487]">Completed</p>
          <p className="mt-2 text-[28px] leading-none font-medium tabular-nums text-[#111827]">
            {summary.completed}
          </p>
        </div>
      </div>

      {/* 3D Task Matrix */}
      <section className="rounded-2xl border border-[#111827]/8 bg-white p-6">
        <div className="mb-4">
          <h2 className="text-base font-medium text-[#111827]">3D task workflow matrix</h2>
          <p className="text-xs text-[#6b7487]">
            Spatial view grouped by status lane with height encoded by priority
          </p>
        </div>
        <ProjectTasks3D tasks={tasks} />
      </section>

      {/* Tasks + Members */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 rounded-2xl border border-[#111827]/8 bg-white p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-base font-medium text-[#111827]">Project tasks</h2>
            <span className="font-mono text-xs text-[#6b7487] tabular-nums">
              {tasks.length} total
            </span>
          </div>

          {tasks.length === 0 ? (
            <EmptyState
              icon={CheckSquare}
              title="No tasks in this project"
              description="Create the first task and assign it to a project member"
            />
          ) : (
            <div className="divide-y divide-[#111827]/8">
              {tasks.map((task) => (
                <Link
                  key={task.id}
                  to={`/tasks/${task.id}`}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[#f5f7fa] rounded-lg transition-colors duration-150 ease-arth"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#111827] truncate">{task.title}</p>
                    <p className="mt-1 text-xs text-[#6b7487] truncate">
                      Assignee: {task.assignee ? task.assignee.name : "Unassigned"} · Due{" "}
                      {formatDate(task.due_date)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <PriorityTag priority={task.priority} />
                    <StatusBadge status={task.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-4 rounded-2xl border border-[#111827]/8 bg-white p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-medium text-[#111827]">Members</h2>
              <p className="font-mono text-xs text-[#6b7487] tabular-nums">
                {project.members?.length || 0} collaborators
              </p>
            </div>
            {isOwner && (
              <button
                type="button"
                onClick={() => {
                  setMemberError("");
                  setMemberOpen(true);
                }}
                className="h-8 px-3 rounded-lg border border-[#111827]/12 bg-white text-xs font-medium text-[#111827] inline-flex items-center gap-2 hover:bg-[#eceff4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40"
              >
                <UserPlus size={16} strokeWidth={1.5} />
                <span>Add</span>
              </button>
            )}
          </div>

          <ul className="divide-y divide-[#111827]/8">
            {(project.members || []).map((member) => (
              <li key={member.id} className="py-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-[#111827] truncate">{member.name}</p>
                    {member.is_owner && (
                      <span className="font-mono text-xs text-[#1d4ed8]">Owner</span>
                    )}
                  </div>
                  <p className="text-xs text-[#6b7487] truncate">{member.email}</p>
                </div>

                {isOwner && !member.is_owner && (
                  <button
                    type="button"
                    onClick={() => handleRemoveMember(member)}
                    aria-label={`Remove ${member.name}`}
                    className="h-7 w-7 inline-flex items-center justify-center rounded-md text-[#6b7487] hover:bg-[#dc2626]/10 hover:text-[#dc2626] transition-colors duration-150 ease-arth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]/40"
                  >
                    <X size={16} strokeWidth={1.5} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Edit project modal (owner only) */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit project">
        <form onSubmit={handleUpdateProject} className="space-y-4" noValidate>
          {editError && <ErrorBanner message={editError} onDismiss={() => setEditError("")} />}
          <div>
            <label htmlFor="edit-proj-name" className="block text-xs font-medium text-[#4b5565] mb-2">
              Project name
            </label>
            <input
              id="edit-proj-name"
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full h-10 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm text-[#111827] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
            />
          </div>
          <div>
            <label htmlFor="edit-proj-desc" className="block text-xs font-medium text-[#4b5565] mb-2">
              Description
            </label>
            <textarea
              id="edit-proj-desc"
              rows={3}
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              className="w-full rounded-lg border border-[#111827]/12 bg-white p-3 text-sm text-[#111827] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="h-9 px-4 rounded-lg border border-[#111827]/12 bg-white text-sm font-medium text-[#4b5565] hover:bg-[#eceff4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingProject}
              className="h-9 px-4 rounded-lg bg-[#111827] text-white text-sm font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(17,24,39,0.05)] hover:bg-[#1f2937] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40"
            >
              {savingProject ? "Saving" : "Save changes"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add member modal (owner only) */}
      <Modal open={memberOpen} onClose={() => setMemberOpen(false)} title="Add project member">
        <form onSubmit={handleAddMember} className="space-y-4" noValidate>
          {memberError && <ErrorBanner message={memberError} onDismiss={() => setMemberError("")} />}

          <div className="inline-flex rounded-lg border border-[#111827]/12 bg-[#f5f7fa] p-1">
            <button
              type="button"
              onClick={() => {
                setMemberMode("email");
                setMemberValue("");
              }}
              className={`h-7 px-3 rounded text-xs font-medium transition-colors duration-150 ease-arth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40 ${
                memberMode === "email" ? "bg-white text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.05)]" : "text-[#4b5565]"
              }`}
            >
              By email
            </button>
            <button
              type="button"
              onClick={() => {
                setMemberMode("user_id");
                setMemberValue("");
              }}
              className={`h-7 px-3 rounded text-xs font-medium transition-colors duration-150 ease-arth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40 ${
                memberMode === "user_id" ? "bg-white text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.05)]" : "text-[#4b5565]"
              }`}
            >
              By user ID
            </button>
          </div>

          <div>
            <label htmlFor="add-member-val" className="block text-xs font-medium text-[#4b5565] mb-2">
              {memberMode === "email" ? "User email" : "User ID"}
            </label>
            <input
              id="add-member-val"
              type={memberMode === "email" ? "email" : "number"}
              value={memberValue}
              onChange={(e) => setMemberValue(e.target.value)}
              placeholder={memberMode === "email" ? "teammate@company.com" : "2"}
              className="w-full h-10 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm text-[#111827] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setMemberOpen(false)}
              className="h-9 px-4 rounded-lg border border-[#111827]/12 bg-white text-sm font-medium text-[#4b5565] hover:bg-[#eceff4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={addingMember}
              className="h-9 px-4 rounded-lg bg-[#111827] text-white text-sm font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(17,24,39,0.05)] hover:bg-[#1f2937] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40"
            >
              {addingMember ? "Adding" : "Add member"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Create task modal */}
      <Modal open={taskOpen} onClose={() => setTaskOpen(false)} title="Create task">
        <form onSubmit={handleCreateTask} className="space-y-4" noValidate>
          {taskError && <ErrorBanner message={taskError} onDismiss={() => setTaskError("")} />}

          <div>
            <label htmlFor="task-title" className="block text-xs font-medium text-[#4b5565] mb-2">
              Title
            </label>
            <input
              id="task-title"
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Implement token refresh interceptor"
              className="w-full h-10 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm text-[#111827] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
            />
          </div>

          <div>
            <label htmlFor="task-desc" className="block text-xs font-medium text-[#4b5565] mb-2">
              Description
            </label>
            <textarea
              id="task-desc"
              rows={3}
              value={taskDescription}
              onChange={(e) => setTaskDescription(e.target.value)}
              placeholder="Acceptance criteria and implementation notes"
              className="w-full rounded-lg border border-[#111827]/12 bg-white p-3 text-sm text-[#111827] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="task-assignee" className="block text-xs font-medium text-[#4b5565] mb-2">
                Assignee
              </label>
              <select
                id="task-assignee"
                value={taskAssigneeId}
                onChange={(e) => setTaskAssigneeId(e.target.value)}
                className="w-full h-10 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm text-[#111827] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
              >
                <option value="">Unassigned</option>
                {(project.members || []).map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-priority" className="block text-xs font-medium text-[#4b5565] mb-2">
                Priority
              </label>
              <select
                id="task-priority"
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value)}
                className="w-full h-10 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm text-[#111827] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
              >
                {PRIORITY_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-due" className="block text-xs font-medium text-[#4b5565] mb-2">
                Due date
              </label>
              <input
                id="task-due"
                type="date"
                value={taskDueDate}
                onChange={(e) => setTaskDueDate(e.target.value)}
                className="w-full h-10 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm text-[#111827] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setTaskOpen(false)}
              className="h-9 px-4 rounded-lg border border-[#111827]/12 bg-white text-sm font-medium text-[#4b5565] hover:bg-[#eceff4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingTask}
              className="h-9 px-4 rounded-lg bg-[#111827] text-white text-sm font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(17,24,39,0.05)] hover:bg-[#1f2937] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40"
            >
              {creatingTask ? "Creating" : "Create task"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
