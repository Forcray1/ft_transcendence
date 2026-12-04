import { createContext, useContext, useEffect, useState } from "react";
import * as authApi from "../api/auth";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // On startup, ask the server who is logged in (restores the session after a refresh).
  useEffect(() => {
    let cancelled = false;
    authApi
      .getSession()
      .then((current) => {
        if (!cancelled) setUser(current);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function login(email, password) {
    setUser(await authApi.login(email, password));
  }

  async function logout() {
    await authApi.logout();
    setUser(null);
  }

  const value = { user, setUser, loading, login, logout };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// A small hook so components write `const { user } = useAuth()`.
export function useAuth() {
  return useContext(AuthContext);
}
