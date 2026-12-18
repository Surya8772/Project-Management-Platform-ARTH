import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, FolderKanban, Plus } from "lucide-react";
import { EmptyState } from "../components/EmptyState";
import { ErrorBanner } from "../components/ErrorBanner";
import { LoadingSkeleton } from "../components/LoadingSkeleton";
import { PriorityTag, StatusBadge } from "../components/StatusBadge";
import { WorkspaceTopology3D } from "../components/three/WorkspaceTopology3D";
import { dashboardService } from "../services/dashboardService";
import { projectService } from "../services/projectService";
import { taskService } from "../services/taskService";
import { extractApiError, formatDate } from "../utils/formatters";

function StatCard({ label, value, detail, accent = false }) {
  return (
    <div className="rounded-xl border border-[#111827]/8 bg-white p-5 flex flex-col justify-between">
      <p className="text-xs font-medium text-[#6b7487]">{label}</p>
      <p
        className={`mt-3 text-3xl font-medium tracking-tight tabular-nums ${
          accent ? "text-[#1d4ed8]" : "text-[#111827]"
        }`}
      >
        {value}
      </p>
      <p className="mt-2 text-xs text-[#6b7487]">{detail}</p>
    </div>
  );
}

export function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [statsData, projectList, taskResult] = await Promise.all([
        dashboardService.getStats(),
        projectService.listProjects(),
        taskService.searchTasks({ page: 1, limit: 25 }),
      ]);
      setStats(statsData);
      setProjects(projectList || []);
      setTasks(taskResult.tasks || []);
    } catch (err) {
      setError(extractApiError(err, "Failed to load dashboard data."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <div className="space-y-8 arth-enter">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-[#111827]">Dashboard</h1>
          <p className="mt-1 text-sm text-[#4b5565]">
            Scoped overview across your active projects and assigned work
          </p>
        </div>
        <Link
          to="/projects"
          className="h-9 px-4 rounded-lg bg-[#111827] text-white text-sm font-medium inline-flex items-center gap-2 hover:bg-[#1f2937] transition-colors duration-150 ease-arth"
        >
          <Plus size={16} strokeWidth={1.5} />
          <span>New project</span>
        </Link>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError("")} />}

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <>
          {/* 5 required stat cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <StatCard
              label="Total projects"
              value={stats?.total_projects ?? 0}
              detail="Member-visible workspaces"
            />
            <StatCard
              label="Active projects"
              value={stats?.active_projects ?? 0}
              detail="With non-completed tasks"
              accent
            />
            <StatCard
              label="Total tasks"
              value={stats?.total_tasks ?? 0}
              detail="Across all your projects"
            />
            <StatCard
              label="Completed tasks"
              value={stats?.completed_tasks ?? 0}
              detail="Verified completion policy"
            />
            <StatCard
              label="Pending tasks"
              value={stats?.pending_tasks ?? 0}
              detail="Todo and In Progress"
            />
          </div>

          {/* 3D Topology (2/3) + Recent tasks (1/3) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-8 rounded-2xl border border-[#111827]/8 bg-white p-6">
              <div className="flex items-center justify-between gap-4 mb-4">
                <div>
                  <h2 className="text-base font-medium text-[#111827]">
                    Workspace 3D topology
                  </h2>
                  <p className="text-xs text-[#6b7487]">
                    Stacked task status volume per visible project
                  </p>
                </div>
                <Link
                  to="/projects"
                  className="text-xs font-medium text-[#1d4ed8] hover:underline inline-flex items-center gap-2"
                >
                  <span>All projects</span>
                  <ArrowUpRight size={16} strokeWidth={1.5} />
                </Link>
              </div>
              <WorkspaceTopology3D projects={projects} tasks={tasks} />
            </section>

            <section className="lg:col-span-4 rounded-2xl border border-[#111827]/8 bg-white p-6 flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="text-base font-medium text-[#111827]">Recent tasks</h2>
                <Link
                  to="/tasks"
                  className="text-xs font-medium text-[#1d4ed8] hover:underline"
                >
                  View all
                </Link>
              </div>

              {tasks.length === 0 ? (
                <p className="text-sm text-[#6b7487] my-auto text-center py-8">
                  No tasks yet across your projects
                </p>
              ) : (
                <ul className="divide-y divide-[#111827]/8">
                  {tasks.slice(0, 6).map((task) => (
                    <li key={task.id} className="py-3">
                      <Link
                        to={`/tasks/${task.id}`}
                        className="group flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#111827] truncate group-hover:text-[#1d4ed8] transition-colors duration-150 ease-arth">
                            {task.title}
                          </p>
                          <p className="mt-1 text-xs text-[#6b7487] truncate">
                            {task.project_name}
                          </p>
                        </div>
                        <div className="shrink-0 flex flex-col items-end gap-1">
                          <StatusBadge status={task.status} />
                          <PriorityTag priority={task.priority} />
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Recent projects */}
          <section className="rounded-2xl border border-[#111827]/8 bg-white p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="text-base font-medium text-[#111827]">Recent projects</h2>
              <Link
                to="/projects"
                className="text-xs font-medium text-[#1d4ed8] hover:underline"
              >
                Manage projects
              </Link>
            </div>

            {projects.length === 0 ? (
              <EmptyState
                icon={FolderKanban}
                title="No projects yet"
                description="Create your first project to organize tasks and invite collaborators."
                action={
                  <Link
                    to="/projects"
                    className="h-9 px-4 rounded-lg bg-[#111827] text-white text-sm font-medium inline-flex items-center gap-2 hover:bg-[#1f2937]"
                  >
                    <span>Go to projects</span>
                  </Link>
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {projects.slice(0, 6).map((project) => (
                  <Link
                    key={project.id}
                    to={`/projects/${project.id}`}
                    className="rounded-xl border border-[#111827]/8 bg-[#f5f7fa] p-5 hover:bg-white hover:border-[#111827]/15 transition-colors duration-150 ease-arth"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-medium text-[#111827] truncate">
                        {project.name}
                      </h3>
                      <span className="font-mono text-xs text-[#6b7487] tabular-nums shrink-0">
                        {project.task_count} tasks
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-[#4b5565] line-clamp-2 min-h-8">
                      {project.description || "No description"}
                    </p>
                    <div className="mt-4 pt-3 border-t border-[#111827]/8 flex items-center justify-between text-xs text-[#6b7487]">
                      <span className="truncate">Owner: {project.owner?.name}</span>
                      <span className="font-mono tabular-nums">{formatDate(project.created_at)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
