import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FolderKanban, Plus, Users } from "lucide-react";
import { EmptyState } from "../components/EmptyState";
import { ErrorBanner } from "../components/ErrorBanner";
import { LoadingSkeleton } from "../components/LoadingSkeleton";
import { Modal } from "../components/Modal";
import { projectService } from "../services/projectService";
import { extractApiError, formatDate } from "../utils/formatters";

export function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState("");
  const [creating, setCreating] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const list = await projectService.listProjects();
      setProjects(list || []);
    } catch (err) {
      setError(extractApiError(err, "Unable to load projects."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  async function handleCreate(e) {
    e.preventDefault();
    setFormError("");
    if (!name.trim()) {
      setFormError("Project name is required.");
      return;
    }

    setCreating(true);
    try {
      const created = await projectService.createProject({
        name: name.trim(),
        description: description.trim(),
      });
      setProjects((prev) => [created, ...prev]);
      setName("");
      setDescription("");
      setCreateOpen(false);
    } catch (err) {
      setFormError(extractApiError(err, "Failed to create project."));
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6 arth-enter">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-[#171717]">Projects</h1>
          <p className="mt-1 text-sm text-[#525252]">
            Workspaces where you are an owner or invited member
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError("");
            setCreateOpen(true);
          }}
          className="h-9 px-4 rounded-lg bg-[#171717] text-white text-sm font-medium inline-flex items-center gap-2 hover:bg-[#27272a] transition-colors duration-150 ease-arth focus:outline-none focus:ring-2 focus:ring-[#2563eb]/40"
        >
          <Plus size={16} strokeWidth={1.5} />
          <span>New project</span>
        </button>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError("")} />}

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Create a project to start tracking tasks and collaborating with team members."
          action={
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="h-9 px-4 rounded-lg bg-[#171717] text-white text-sm font-medium inline-flex items-center gap-2 hover:bg-[#27272a]"
            >
              <Plus size={16} strokeWidth={1.5} />
              <span>Create project</span>
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((project) => (
            <Link
              key={project.id}
              to={`/projects/${project.id}`}
              className="rounded-2xl border border-[#171717]/8 bg-white p-5 flex flex-col justify-between hover:border-[#171717]/20 transition-colors duration-150 ease-arth"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-base font-medium text-[#171717] truncate">
                    {project.name}
                  </h2>
                  <span className="font-mono text-xs text-[#737373] tabular-nums shrink-0">
                    #{project.id}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#525252] line-clamp-2 min-h-[40px]">
                  {project.description || "No description provided"}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-[#171717]/8 space-y-2 text-xs text-[#525252]">
                <div className="flex items-center justify-between">
                  <span className="truncate">Owner: {project.owner?.name}</span>
                  <span className="font-mono text-[#737373] tabular-nums">
                    {formatDate(project.created_at)}
                  </span>
                </div>
                <div className="flex items-center gap-4 font-mono text-[#737373] tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Users size={14} strokeWidth={1.5} />
                    <span>{project.member_count} members</span>
                  </span>
                  <span>{project.task_count} tasks</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create project">
        <form onSubmit={handleCreate} className="space-y-4" noValidate>
          {formError && <ErrorBanner message={formError} onDismiss={() => setFormError("")} />}

          <div>
            <label htmlFor="proj-name" className="block text-xs font-medium text-[#525252] mb-1.5">
              Project name
            </label>
            <input
              id="proj-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Core API Platform"
              className="w-full h-10 rounded-lg border border-[#171717]/12 bg-white px-3 text-sm text-[#171717] focus:border-[#2563eb] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20"
            />
          </div>

          <div>
            <label htmlFor="proj-desc" className="block text-xs font-medium text-[#525252] mb-1.5">
              Description
            </label>
            <textarea
              id="proj-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Scope, goals, and key deliverables"
              className="w-full rounded-lg border border-[#171717]/12 bg-white p-3 text-sm text-[#171717] focus:border-[#2563eb] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="h-9 px-4 rounded-lg border border-[#171717]/12 bg-white text-sm font-medium text-[#525252] hover:bg-[#f4f4f5]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="h-9 px-4 rounded-lg bg-[#171717] text-white text-sm font-medium hover:bg-[#27272a] disabled:opacity-50"
            >
              {creating ? "Creating" : "Create project"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
