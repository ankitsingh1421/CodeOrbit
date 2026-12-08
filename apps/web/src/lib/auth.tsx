"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, type UserSummary } from "./api";

interface StoredSession {
  accessToken: string;
  refreshToken: string;
  user: UserSummary;
}

interface AuthContextValue {
  session: StoredSession | null;
  loading: boolean;
  login: (login: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const STORAGE_KEY = "codeorbit.session";
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<StoredSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        setSession(JSON.parse(raw));
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
    setLoading(false);
  }, []);

  const persist = useCallback((next: StoredSession | null) => {
    setSession(next);
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else localStorage.removeItem(STORAGE_KEY);
  }, []);

  const login = useCallback(
    async (loginInput: string, password: string) => {
      const res = await api.login({ login: loginInput, password });
      persist({ accessToken: res.accessToken, refreshToken: res.refreshToken, user: res.user });
    },
    [persist],
  );

  const register = useCallback(
    async (username: string, email: string, password: string) => {
      const res = await api.register({ username, email, password });
      persist({ accessToken: res.accessToken, refreshToken: res.refreshToken, user: res.user });
    },
    [persist],
  );

  const logout = useCallback(() => {
    if (!session) {
      persist(null);
      return Promise.resolve();
    }
    return api.logout(session.refreshToken, session.accessToken).finally(() => persist(null));
  }, [persist, session]);

  const value = useMemo(
    () => ({ session, loading, login, register, logout }),
    [session, loading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
