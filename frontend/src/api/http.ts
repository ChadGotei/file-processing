import axios from "axios";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:5000/api";

// setup of api
export const api = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: {
    Accept: "application/json",
  },
});

api.interceptors.response.use(undefined, (error) => {
  const url = error.config?.url ?? "";
  if (error.response?.status === 401 && !url.startsWith("/auth/")) {
    window.dispatchEvent(new Event("session-expired"));
  }
  return Promise.reject(error);
});
