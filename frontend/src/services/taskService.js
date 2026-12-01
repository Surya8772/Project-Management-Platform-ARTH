import api from "./api";

export const taskService = {
  async listProjectTasks(projectId) {
    const response = await api.get(`/projects/${projectId}/tasks`);
    return response.data.data;
  },

  async createTask(projectId, payload) {
    const response = await api.post(`/projects/${projectId}/tasks`, payload);
    return response.data.data;
  },

  async getTask(taskId) {
    const response = await api.get(`/tasks/${taskId}`);
    return response.data.data;
  },

  async updateTask(taskId, payload, { partial = false } = {}) {
    const method = partial ? "patch" : "put";
    const response = await api[method](`/tasks/${taskId}`, payload);
    return response.data.data;
  },

  async deleteTask(taskId) {
    await api.delete(`/tasks/${taskId}`);
  },

  async searchTasks(params = {}) {
    const cleaned = {};
    for (const [key, val] of Object.entries(params)) {
      if (val !== undefined && val !== null && val !== "") {
        cleaned[key] = val;
      }
    }
    const response = await api.get("/tasks", { params: cleaned });
    return response.data.data;
  },
};
