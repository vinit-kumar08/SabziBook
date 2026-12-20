import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { api, setExpiredHandler, tokenStore } from "./api";

type AuthState = {
  ready: boolean;
  loggedIn: boolean;
  login: (password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState>(null as any);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    tokenStore.get().then((t) => {
      setLoggedIn(!!t);
      setReady(true);
    });
    setExpiredHandler(() => setLoggedIn(false));
    return () => setExpiredHandler(null);
  }, []);

  async function login(password: string) {
    const res = await api.post("/auth/login", { password });
    await tokenStore.set(res.token);
    setLoggedIn(true);
  }

  async function logout() {
    await tokenStore.clear();
    setLoggedIn(false);
  }

  return (
    <AuthContext.Provider value={{ ready, loggedIn, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}