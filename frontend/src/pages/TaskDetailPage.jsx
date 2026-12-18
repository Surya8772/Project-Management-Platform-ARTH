import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Trash2 } from "lucide-react";
import { ErrorBanner } from "../components/ErrorBanner";
import { LoadingSkeleton } from "../components/LoadingSkeleton";
import { PriorityTag, StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../hooks/useAuth";
import { projectService } from "../services/projectService";
import { taskService } from "../services/taskService";
import {
  PRIORITY_OPTIONS,
  STATUS_OPTIONS,
  extractApiError,
  formatDateTime,
} from "../utils/formatters";

export function TaskDetailPage() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [task, setTask] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [saving, setSaving] = useState(false);

  // Edit form controlled fields
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [status, setStatus] = useState("Todo");
  const [assigneeId, setAssigneeId] = useState("");
  const [dueDate, setDueDate] = useState("");

  const syncForm = useCallback((t) => {
    setTitle(t.title || "");
    setDescription(t.description || "");
    setPriority(t.priority || "Medium");
    setStatus(t.status || "Todo");
    setAssigneeId(t.assignee?.id ? String(t.assignee.id) : "");
    setDueDate(t.due_date || "");
  }, []);

  const loadTask = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const taskData = await taskService.getTask(taskId);
      setTask(taskData);
      syncForm(taskData);
      const memberList = await projectService.listMembers(taskData.project_id);
      setMembers(memberList || []);
    } catch (err) {
      setLoadError(extractApiError(err, "Task not found or inaccessible."));
    } finally {
      setLoading(false);
    }
  }, [taskId, syncForm]);

  useEffect(() => {
    loadTask();
  }, [loadTask]);

  async function handleQuickStatusChange(nextStatus) {
    setActionError("");
    setSuccessMsg("");
    setSaving(true);
    try {
      const updated = await taskService.updateTask(
        task.id,
        { status: nextStatus },
        { partial: true }
      );
      // Update UI state only after successful backend response
      setTask(updated);
      syncForm(updated);
      setSuccessMsg(`Status updated to ${updated.status}.`);
    } catch (err) {
      setActionError(extractApiError(err, "Unable to change task status."));
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    setActionError("");
    setSuccessMsg("");

    if (!title.trim()) {
      setActionError("Task title cannot be blank.");
      return;
    }

    setSaving(true);
    try {
      const updated = await taskService.updateTask(
        task.id,
        {
          title: title.trim(),
          description: description.trim(),
          priority,
          status,
          assignee_id: assigneeId ? Number(assigneeId) : null,
          due_date: dueDate || null,
        },
        { partial: false }
      );
      // Update UI state only after successful backend response
      setTask(updated);
      syncForm(updated);
      setSuccessMsg("Task changes saved.");
    } catch (err) {
      setActionError(extractApiError(err, "Unable to update task."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTask() {
    if (!window.confirm(`Delete task "${task.title}"?`)) {
      return;
    }
    setActionError("");
    try {
      await taskService.deleteTask(task.id);
      navigate(`/projects/${task.project_id}`, { replace: true });
    } catch (err) {
      setActionError(extractApiError(err, "Unable to delete task."));
    }
  }

  if (loading) return <LoadingSkeleton rows={5} />;

  if (loadError || !task) {
    return (
      <div className="space-y-4">
        <Link
          to="/tasks"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#4b5565] hover:text-[#111827]"
        >
          <ArrowLeft size={16} strokeWidth={1.5} />
          <span>Back to tasks</span>
        </Link>
        <ErrorBanner message={loadError || "Task not found."} />
      </div>
    );
  }

  const canDelete = Boolean(
    user && task.project_owner_id === user.id && task.status === "Todo"
  );

  return (
    <div className="space-y-8 arth-enter">
      <div>
        <Link
          to={`/projects/${task.project_id}`}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#6b7487] hover:text-[#111827] mb-3"
        >
          <ArrowLeft size={16} strokeWidth={1.5} />
          <span>{task.project_name}</span>
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={task.status} />
              <PriorityTag priority={task.priority} />
              <span className="font-mono text-xs text-[#6b7487] tabular-nums">
                Task #{task.id}
              </span>
            </div>
            <h1 className="mt-2 text-[28px] leading-[1.15] font-medium text-[#111827]">
              {task.title}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="quick-status" className="sr-only">
              Change status
            </label>
            <select
              id="quick-status"
              disabled={saving}
              value={task.status}
              onChange={(e) => handleQuickStatusChange(e.target.value)}
              className="h-9 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm font-medium text-[#111827] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 disabled:opacity-50"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            {canDelete && (
              <button
                type="button"
                onClick={handleDeleteTask}
                className="h-9 px-3 rounded-lg border border-[#dc2626]/25 bg-white text-sm font-medium text-[#dc2626] inline-flex items-center gap-2 hover:bg-[#dc2626]/5 transition-colors duration-150 ease-arth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]/40"
              >
                <Trash2 size={16} strokeWidth={1.5} />
                <span>Delete</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {actionError && <ErrorBanner message={actionError} onDismiss={() => setActionError("")} />}
      {successMsg && (
        <div className="rounded-lg border border-[#16a34a]/25 bg-[#16a34a]/5 px-4 py-3 text-sm text-[#16a34a]">
          {successMsg}
        </div>
      )}

      {/* Metadata card */}
      <div className="rounded-2xl border border-[#111827]/8 bg-white p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
        <div>
          <p className="text-xs text-[#6b7487]">Creator</p>
          <p className="mt-1 font-medium text-[#111827]">{task.created_by?.name}</p>
        </div>
        <div>
          <p className="text-xs text-[#6b7487]">Assignee</p>
          <p className="mt-1 font-medium text-[#111827]">
            {task.assignee ? task.assignee.name : "Unassigned"}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#6b7487]">Created</p>
          <p className="mt-1 font-mono text-xs text-[#4b5565] tabular-nums">
            {formatDateTime(task.created_at)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#6b7487]">Updated</p>
          <p className="mt-1 font-mono text-xs text-[#4b5565] tabular-nums">
            {formatDateTime(task.updated_at)}
          </p>
        </div>
      </div>

      {/* Edit form */}
      <form
        onSubmit={handleSaveEdit}
        className="rounded-2xl border border-[#111827]/8 bg-white p-6 space-y-4"
        noValidate
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#111827]/8">
          <h2 className="text-base font-medium text-[#111827]">Task details</h2>
          <span className="text-xs text-[#6b7487]">
            Completion requires assignee, title, and description
          </span>
        </div>

        <div>
          <label htmlFor="detail-title" className="block text-xs font-medium text-[#4b5565] mb-2">
            Title
          </label>
          <input
            id="detail-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full h-10 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm text-[#111827] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
          />
        </div>

        <div>
          <label htmlFor="detail-desc" className="block text-xs font-medium text-[#4b5565] mb-2">
            Description
          </label>
          <textarea
            id="detail-desc"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add full task details before completing"
            className="w-full rounded-lg border border-[#111827]/12 bg-white p-3 text-sm text-[#111827] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="detail-assignee" className="block text-xs font-medium text-[#4b5565] mb-2">
              Assignee
            </label>
            <select
              id="detail-assignee"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="w-full h-10 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm text-[#111827] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="detail-status" className="block text-xs font-medium text-[#4b5565] mb-2">
              Status
            </label>
            <select
              id="detail-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full h-10 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm text-[#111827] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="detail-priority" className="block text-xs font-medium text-[#4b5565] mb-2">
              Priority
            </label>
            <select
              id="detail-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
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
            <label htmlFor="detail-due" className="block text-xs font-medium text-[#4b5565] mb-2">
              Due date
            </label>
            <input
              id="detail-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full h-10 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm text-[#111827] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="h-9 px-4 rounded-lg bg-[#111827] text-white text-sm font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(17,24,39,0.05)] hover:bg-[#1f2937] disabled:opacity-50 transition-colors duration-150 ease-arth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40"
          >
            {saving ? "Saving" : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
