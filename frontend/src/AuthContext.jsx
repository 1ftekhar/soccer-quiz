// Who is logged in, shared with the whole app.
//
// React "context" lets any component read a value without passing it down
// through every component in between ("prop drilling"). Here the value is
// the current user plus login/register/logout functions.
//
// Usage in any component:
//   const { user, login, logout } = useAuth();
import { createContext, useContext, useEffect, useState } from "react";

import { api, clearToken, getToken, setToken, setUnauthorizedHandler } from "./api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // If a token is saved from a previous visit, we must ask the server who it
  // belongs to before deciding whether the user is logged in.
  const [checking, setChecking] = useState(() => getToken() !== null);

  // If any API call finds the token has expired, forget the user.
  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    return () => setUnauthorizedHandler(null);
  }, []);

  // On page load: turn a saved token back into a logged-in user.
  useEffect(() => {
    if (!getToken()) return;
    let ignore = false;
    api("/auth/me")
      .then((me) => {
        if (ignore) return;
        setUser(me);
        // Renew the login, so it lasts another 30 days from today. If this
        // fails (say the server is waking up), the current token still works.
        api("/auth/refresh", { method: "POST" })
          .then(({ access_token }) => setToken(access_token))
          .catch(() => {});
      })
      .catch(() => {
        // An invalid token was already cleared by api.js; otherwise (e.g. the
        // server is down) we just stay logged out for now.
      })
      .finally(() => {
        if (!ignore) setChecking(false);
      });
    return () => {
      ignore = true;
    };
  }, []);

  async function login(username, password) {
    const { access_token } = await api("/auth/login", {
      method: "POST",
      form: { username, password },
    });
    setToken(access_token);
    setUser(await api("/auth/me"));
  }

  async function register(username, password) {
    await api("/auth/register", { method: "POST", json: { username, password } });
    await login(username, password); // sign straight in after signing up
  }

  function logout() {
    clearToken();
    setUser(null);
  }

  // React 19: a context object can be used directly as its provider.
  return <AuthContext value={{ user, checking, login, register, logout }}>{children}</AuthContext>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (value === null) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return value;
}
