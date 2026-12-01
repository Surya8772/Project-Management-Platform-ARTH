import axios from "axios";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";

const TOKEN_KEYS = {
  ACCESS: "arth_access_token",
  REFRESH: "arth_refresh_token",
};

export function getAccessToken() {
  return localStorage.getItem(TOKEN_KEYS.ACCESS);
}

export function getRefreshToken() {
  return localStorage.getItem(TOKEN_KEYS.REFRESH);
}

export function setTokens(access, refresh) {
  if (access) localStorage.setItem(TOKEN_KEYS.ACCESS, access);
  if (refresh) localStorage.setItem(TOKEN_KEYS.REFRESH, refresh);
}

export function clearTokens() {
  localStorage.removeItem(TOKEN_KEYS.ACCESS);
  localStorage.removeItem(TOKEN_KEYS.REFRESH);
}

let sessionExpiredHandler = null;
export function registerSessionExpiredHandler(fn) {
  sessionExpiredHandler = fn;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

const PUBLIC_AUTH_PATHS = ["/auth/login", "/auth/register", "/auth/token/refresh"];

api.interceptors.request.use((config) => {
  const isPublicAuth = PUBLIC_AUTH_PATHS.some((path) =>
    (config.url || "").includes(path)
  );
  if (!isPublicAuth) {
    const token = getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

let isRefreshing = false;
let failedQueue = [];

function processQueue(error, token = null) {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) {
      reject(error);
    } else {
      resolve(token);
    }
  });
  failedQueue = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const isPublicAuth = PUBLIC_AUTH_PATHS.some((path) =>
      (originalRequest?.url || "").includes(path)
    );

    if (status === 401 && originalRequest && !originalRequest._retry && !isPublicAuth) {
      const refresh = getRefreshToken();
      if (!refresh) {
        clearTokens();
        if (sessionExpiredHandler) sessionExpiredHandler();
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((newToken) => {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const res = await axios.post(`${API_BASE_URL}/auth/token/refresh`, {
          refresh,
        });
        const newAccess = res.data?.data?.access;
        if (!newAccess) {
          throw new Error("Missing refreshed access token");
        }
        setTokens(newAccess, null);
        processQueue(null, newAccess);
        originalRequest.headers.Authorization = `Bearer ${newAccess}`;
        return api(originalRequest);
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        clearTokens();
        if (sessionExpiredHandler) sessionExpiredHandler();
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;
