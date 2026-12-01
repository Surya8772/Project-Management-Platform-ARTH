import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FolderKanban, GripVertical, Plus, Upload, Users } from "lucide-react";
import { EmptyState } from "../components/EmptyState";
import { ErrorBanner } from "../components/ErrorBanner";
import { LoadingSkeleton } from "../components/LoadingSkeleton";
import { Modal } from "../components/Modal";
import { projectService } from "../services/projectService";
import { extractApiError, formatDate } from "../utils/formatters";

const PROJECT_BLUEPRINTS = [
  {
    id: "api-service",
    name: "Core API Service",
    description: "REST endpoints, schema validation, authentication, and integration tests.",
  },
  {
    id: "ui-release",
    name: "Frontend Release",
    description: "Component architecture, responsive views, and accessibility verification.",
  },
  {
    id: "qa-audit",
    name: "Security & QA Audit",
    description: "Policy checks, regression testing, and release readiness review.",
  },
];

async function parseDroppedProjectFile(file) {
  const raw = await file.text();
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error("Dropped file is empty.");
  }

  if (file.name.toLowerCase().endsWith(".json")) {
    const parsed = JSON.parse(trimmed);
    const name = String(parsed.name || "").trim();
    if (!name) {
      throw new Error("JSON file must include a non-empty 'name' field.");
    }
    return {
      name,
      description: String(parsed.description || "").trim(),
    };
  }

  const lines = trimmed.split(/\r?\n/).map((line) => line.trim());
  const firstLine = lines[0].replace(/^#+\s*/, "").trim();
  if (!firstLine) {
    throw new Error("Could not extract a project name from the dropped file.");
  }
  const rest = lines.slice(1).join("\n").trim();
  return { name: firstLine.slice(0, 200), description: rest };
}

export function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState("");
  const [creating, setCreating] = useState(false);

  const [dropActive, setDropActive] = useState(false);
  const [modalDropActive, setModalDropActive] = useState(false);
  const [dropCreating, setDropCreating] = useState(false);
  const fileInputRef = useRef(null);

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

  async function createAndPrependProject(payload) {
    const created = await projectService.createProject(payload);
    setProjects((prev) => [created, ...prev]);
    return created;
  }

  async function handleCreate(e) {
    e.preventDefault();
    setFormError("");
    if (!name.trim()) {
      setFormError("Project name is required.");
      return;
    }

    setCreating(true);
    try {
      await createAndPrependProject({
        name: name.trim(),
        description: description.trim(),
      });
      setName("");
      setDescription("");
      setCreateOpen(false);
    } catch (err) {
      setFormError(extractApiError(err, "Failed to create project."));
    } finally {
      setCreating(false);
    }
  }

  function handleBlueprintDragStart(e, blueprint) {
    e.dataTransfer.setData("application/x-arth-blueprint", JSON.stringify(blueprint));
    e.dataTransfer.effectAllowed = "copy";
  }

  async function extractDropPayload(e) {
    const blueprintRaw = e.dataTransfer.getData("application/x-arth-blueprint");
    if (blueprintRaw) {
      const bp = JSON.parse(blueprintRaw);
      return { name: bp.name, description: bp.description };
    }

    const file = e.dataTransfer.files?.[0];
    if (file) {
      return parseDroppedProjectFile(file);
    }

    const plainText = e.dataTransfer.getData("text/plain")?.trim();
    if (plainText) {
      const lines = plainText.split(/\r?\n/);
      return {
        name: lines[0].trim().slice(0, 200),
        description: lines.slice(1).join("\n").trim(),
      };
    }

    throw new Error("Drop a blueprint card, a .json/.txt/.md file, or text to add a project.");
  }

  async function handleWorkspaceDrop(e) {
    e.preventDefault();
    setDropActive(false);
    setError("");
    setDropCreating(true);
    try {
      const payload = await extractDropPayload(e);
      await createAndPrependProject(payload);
    } catch (err) {
      setError(err?.response ? extractApiError(err, "Failed to create project.") : err.message);
    } finally {
      setDropCreating(false);
    }
  }

  async function handleModalDrop(e) {
    e.preventDefault();
    setModalDropActive(false);
    setFormError("");
    try {
      const payload = await extractDropPayload(e);
      setName(payload.name);
      setDescription(payload.description);
    } catch (err) {
      setFormError(err.message || "Unable to read dropped item.");
    }
  }

  async function handleFileSelect(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setDropCreating(true);
    try {
      const payload = await parseDroppedProjectFile(file);
      await createAndPrependProject(payload);
    } catch (err) {
      setError(err?.response ? extractApiError(err, "Failed to create project.") : err.message);
    } finally {
      setDropCreating(false);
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

      {/* Drag-and-drop project creation zone */}
      <section className="rounded-2xl border border-[#171717]/8 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-medium text-[#171717]">Quick add via drag and drop</h2>
            <p className="text-xs text-[#737373]">
              Drag a starter blueprint or drop a .json, .md, or .txt project spec file
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {PROJECT_BLUEPRINTS.map((bp) => (
              <button
                key={bp.id}
                type="button"
                draggable
                onDragStart={(e) => handleBlueprintDragStart(e, bp)}
                onClick={() => {
                  setName(bp.name);
                  setDescription(bp.description);
                  setFormError("");
                  setCreateOpen(true);
                }}
                className="h-8 px-2.5 rounded-lg border border-[#171717]/10 bg-[#fafafa] text-xs font-medium text-[#171717] inline-flex items-center gap-1.5 cursor-grab active:cursor-grabbing hover:bg-[#f4f4f5] transition-colors duration-150 ease-arth"
              >
                <GripVertical size={13} strokeWidth={1.5} className="text-[#737373]" />
                <span>{bp.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDropActive(true);
          }}
          onDragLeave={() => setDropActive(false)}
          onDrop={handleWorkspaceDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`rounded-xl border border-dashed px-4 py-5 flex flex-col sm:flex-row items-center justify-center gap-3 text-center cursor-pointer transition-colors duration-150 ease-arth ${
            dropActive
              ? "border-[#2563eb] bg-[#eff6ff]/70 text-[#1d4ed8]"
              : "border-[#171717]/15 bg-[#fafafa] text-[#525252] hover:bg-[#f4f4f5]/70"
          }`}
        >
          <Upload size={16} strokeWidth={1.5} className="shrink-0" />
          <span className="text-xs font-medium">
            {dropCreating
              ? "Creating project..."
              : "Drop a blueprint card or project file (.json, .md, .txt) here to create a project"}
          </span>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.md,.txt,application/json,text/plain,text/markdown"
            onChange={handleFileSelect}
            className="hidden"
          />
        </div>
      </section>

      {error && <ErrorBanner message={error} onDismiss={() => setError("")} />}

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Create a project using the button above or drag and drop a blueprint into the quick-add zone."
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

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setModalDropActive(true);
            }}
            onDragLeave={() => setModalDropActive(false)}
            onDrop={handleModalDrop}
            className={`rounded-lg border border-dashed px-3 py-3 text-xs text-center transition-colors duration-150 ease-arth ${
              modalDropActive
                ? "border-[#2563eb] bg-[#eff6ff]/70 text-[#1d4ed8]"
                : "border-[#171717]/15 bg-[#fafafa] text-[#737373]"
            }`}
          >
            Drop a .json, .md, or .txt file here to prefill fields
          </div>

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
