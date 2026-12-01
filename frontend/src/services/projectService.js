import api from "./api";

export const projectService = {
  async listProjects() {
    const response = await api.get("/projects");
    return response.data.data;
  },

  async createProject(payload) {
    const response = await api.post("/projects", payload);
    return response.data.data;
  },

  async getProject(projectId) {
    const response = await api.get(`/projects/${projectId}`);
    return response.data.data;
  },

  async updateProject(projectId, payload) {
    const response = await api.put(`/projects/${projectId}`, payload);
    return response.data.data;
  },

  async deleteProject(projectId) {
    await api.delete(`/projects/${projectId}`);
  },

  async listMembers(projectId) {
    const response = await api.get(`/projects/${projectId}/members`);
    return response.data.data;
  },

  async addMember(projectId, payload) {
    const response = await api.post(`/projects/${projectId}/members`, payload);
    return response.data.data;
  },

  async removeMember(projectId, userId) {
    await api.delete(`/projects/${projectId}/members/${userId}`);
  },
};
