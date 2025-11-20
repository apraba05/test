import { createContext, useContext, useEffect, useState } from "react";
import api from "../api/http";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); 
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setLoading(false);
      return;
    }

    api.get("/me")
      .then(res => {
        setUser(res.data.data.user);
      })
      .catch(() => {
        localStorage.removeItem("token");
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(username, password) {
    const res = await api.post("/login", { username, password });
    const { token, user } = res.data.data;

    localStorage.setItem("token", token);
    setUser(user);

    return user;
  }

  function logout() {
    localStorage.removeItem("token");
    setUser(null);
  }

  async function changePassword(oldPassword, newPassword) {
    const res = await api.post("/change-password", {
      oldPassword,
      newPassword,
    });

    const { token, user } = res.data.data;

    localStorage.setItem("token", token);
    setUser(user);

    return user;
  }

  return (
    <AuthContext.Provider value={{ user, login, logout, changePassword, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}