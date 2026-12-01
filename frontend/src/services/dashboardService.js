import api from "./api";
import { projectService } from "./projectService";
import { taskService } from "./taskService";

export const dashboardService = {
  async getStats() {
    try {
      const response = await api.get("/dashboard/stats");
      return response.data.data;
    } catch (error) {
      // Fallback before Phase 10 /api/dashboard/stats endpoint is mounted
      if (error.response?.status === 404) {
        const [projects, tasksData] = await Promise.all([
          projectService.listProjects(),
          taskService.searchTasks({ page: 1, limit: 100 }),
        ]);
        const tasks = tasksData.tasks || [];
        const completed = tasks.filter((t) => t.status === "Completed").length;
        const pending = tasks.filter((t) => t.status !== "Completed").length;
        const activeProjectIds = new Set(
          tasks.filter((t) => t.status !== "Completed").map((t) => t.project_id)
        );
        return {
          total_projects: projects.length,
          active_projects: activeProjectIds.size,
          total_tasks: tasksData.total_records ?? tasks.length,
          completed_tasks: completed,
          pending_tasks: pending,
        };
      }
      throw error;
    }
  },
};
