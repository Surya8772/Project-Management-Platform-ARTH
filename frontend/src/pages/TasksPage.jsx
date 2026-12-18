import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckSquare, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { EmptyState } from "../components/EmptyState";
import { ErrorBanner } from "../components/ErrorBanner";
import { LoadingSkeleton } from "../components/LoadingSkeleton";
import { PriorityTag, StatusBadge } from "../components/StatusBadge";
import { projectService } from "../services/projectService";
import { taskService } from "../services/taskService";
import {
  PRIORITY_OPTIONS,
  STATUS_OPTIONS,
  extractApiError,
  formatDate,
} from "../utils/formatters";

export function TasksPage() {
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [meta, setMeta] = useState({
    current_page: 1,
    page_size: 10,
    total_records: 0,
    total_pages: 0,
  });

  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    priority: "",
    project_id: "",
    page: 1,
    limit: 10,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    projectService
      .listProjects()
      .then((list) => setProjects(list || []))
      .catch(() => {});
  }, []);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await taskService.searchTasks(filters);
      setTasks(data.tasks || []);
      setMeta({
        current_page: data.current_page,
        page_size: data.page_size,
        total_records: data.total_records,
        total_pages: data.total_pages,
      });
    } catch (err) {
      setError(extractApiError(err, "Unable to load tasks."));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  function applyFilter(patch) {
    setFilters((prev) => ({ ...prev, ...patch, page: 1 }));
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    applyFilter({ search: searchInput.trim() });
  }

  function handleReset() {
    setSearchInput("");
    setFilters({
      search: "",
      status: "",
      priority: "",
      project_id: "",
      page: 1,
      limit: 10,
    });
  }

  return (
    <div className="space-y-8 arth-enter">
      <div>
        <h1 className="text-[28px] leading-[1.15] font-medium text-[#111827]">My tasks</h1>
        <p className="mt-1 text-sm text-[#4b5565]">
          Tasks across projects you belong to
        </p>
      </div>

      {/* Filters bar */}
      <form
        onSubmit={handleSearchSubmit}
        className="rounded-2xl border border-[#111827]/8 bg-white p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end"
      >
        <div className="sm:col-span-2 lg:col-span-4">
          <label htmlFor="task-search" className="block text-xs font-medium text-[#4b5565] mb-2">
            Search
          </label>
          <div className="relative">
            <Search
              size={16}
              strokeWidth={1.5}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7487]"
            />
            <input
              id="task-search"
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Title or description"
              className="w-full h-9 rounded-lg border border-[#111827]/12 bg-white pl-9 pr-3 text-sm text-[#111827] placeholder:text-[#9ca3af] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
            />
          </div>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-status" className="block text-xs font-medium text-[#4b5565] mb-2">
            Status
          </label>
          <select
            id="filter-status"
            value={filters.status}
            onChange={(e) => applyFilter({ status: e.target.value })}
            className="w-full h-9 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm text-[#111827] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-priority" className="block text-xs font-medium text-[#4b5565] mb-2">
            Priority
          </label>
          <select
            id="filter-priority"
            value={filters.priority}
            onChange={(e) => applyFilter({ priority: e.target.value })}
            className="w-full h-9 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm text-[#111827] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
          >
            <option value="">All priorities</option>
            {PRIORITY_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-project" className="block text-xs font-medium text-[#4b5565] mb-2">
            Project
          </label>
          <select
            id="filter-project"
            value={filters.project_id}
            onChange={(e) => applyFilter({ project_id: e.target.value })}
            className="w-full h-9 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm text-[#111827] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
          >
            <option value="">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2 flex items-center gap-2">
          <button
            type="submit"
            className="flex-1 h-9 px-3 rounded-lg bg-[#111827] text-white text-sm font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(17,24,39,0.05)] hover:bg-[#1f2937] transition-colors duration-150 ease-arth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="h-9 px-3 rounded-lg border border-[#111827]/12 bg-white text-sm font-medium text-[#4b5565] hover:bg-[#eceff4] transition-colors duration-150 ease-arth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40"
          >
            Reset
          </button>
        </div>
      </form>

      {error && <ErrorBanner message={error} onDismiss={() => setError("")} />}

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No matching tasks"
          description="Clear filters or create a task inside a project"
        />
      ) : (
        <div className="rounded-2xl border border-[#111827]/8 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#111827]/8 bg-[#f5f7fa] text-xs font-medium text-[#6b7487]">
                  <th className="py-3 px-4">Task</th>
                  <th className="py-3 px-4">Project</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4 hidden md:table-cell">Assignee</th>
                  <th className="py-3 px-4 text-right hidden sm:table-cell">Due date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#111827]/8 text-sm">
                {tasks.map((task) => (
                  <tr
                    key={task.id}
                    className="hover:bg-[#f5f7fa] transition-colors duration-150 ease-arth"
                  >
                    <td className="py-3 px-4 font-medium text-[#111827]">
                      <Link to={`/tasks/${task.id}`} className="hover:text-[#1d4ed8]">
                        {task.title}
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-[#4b5565]">
                      <Link to={`/projects/${task.project_id}`} className="hover:underline">
                        {task.project_name}
                      </Link>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={task.status} />
                    </td>
                    <td className="py-3 px-4">
                      <PriorityTag priority={task.priority} />
                    </td>
                    <td className="py-3 px-4 text-[#4b5565] hidden md:table-cell">
                      {task.assignee ? task.assignee.name : "Unassigned"}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-[#6b7487] tabular-nums hidden sm:table-cell">
                      {formatDate(task.due_date)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-[#111827]/8 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#4b5565]">
            <span className="font-mono tabular-nums">
              Page {meta.current_page} of {Math.max(1, meta.total_pages)} · {meta.total_records}{" "}
              records
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={meta.current_page <= 1}
                onClick={() => setFilters((prev) => ({ ...prev, page: prev.page - 1 }))}
                className="h-8 px-3 rounded-lg border border-[#111827]/12 bg-white inline-flex items-center gap-2 disabled:opacity-40 hover:bg-[#eceff4] transition-colors duration-150 ease-arth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40"
              >
                <ChevronLeft size={16} strokeWidth={1.5} />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={meta.current_page >= meta.total_pages}
                onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
                className="h-8 px-3 rounded-lg border border-[#111827]/12 bg-white inline-flex items-center gap-2 disabled:opacity-40 hover:bg-[#eceff4] transition-colors duration-150 ease-arth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40"
              >
                <span>Next</span>
                <ChevronRight size={16} strokeWidth={1.5} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
