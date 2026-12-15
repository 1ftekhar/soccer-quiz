// Wraps pages that need a logged-in user.
// Logged out? Go to /login, remembering where the user wanted to go, so the
// login page can send them back there afterwards.
import { Navigate, useLocation } from "react-router";

import { useAuth } from "../AuthContext.jsx";

export default function ProtectedRoute({ children }) {
  const { user, checking } = useAuth();
  const location = useLocation();

  if (checking) {
    // Still asking the server about a saved token: don't redirect yet.
    return <p className="text-sm text-muted">Loading…</p>;
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return children;
}
