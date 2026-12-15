// "/" has no page of its own: logged in, you go straight to picking a game;
// logged out, to the log-in screen (the app's front door, with its name and logo).
import { Navigate } from "react-router";

import { useAuth } from "../AuthContext.jsx";

export default function HomePage() {
  const { user, checking } = useAuth();

  if (checking) {
    return null; // still checking a saved token: don't send anyone anywhere yet
  }
  return <Navigate to={user ? "/play" : "/login"} replace />;
}
