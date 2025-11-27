import axios from "axios";

// ==================================================================
// AXIOS INSTANCE
// ==================================================================
// Configures the base URL for API requests and adds the authorization
// token to the headers if it exists in local storage.

const api = axios.create({
  baseURL: "http://localhost:3000/api",
});

// Automatically attach JWT
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;