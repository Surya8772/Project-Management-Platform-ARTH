import api from "./api";

export const authService = {
  async register({ name, email, password }) {
    const response = await api.post("/auth/register", { name, email, password });
    return response.data.data;
  },

  async login({ email, password }) {
    const response = await api.post("/auth/login", { email, password });
    return response.data.data;
  },

  async logout(refresh) {
    const response = await api.post("/auth/logout", { refresh });
    return response.data;
  },

  async getMe() {
    const response = await api.get("/auth/me");
    return response.data.data;
  },
};
