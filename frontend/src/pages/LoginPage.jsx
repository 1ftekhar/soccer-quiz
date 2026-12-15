import { Link, Navigate, useLocation, useNavigate } from "react-router";

import { useAuth } from "../AuthContext.jsx";
import AuthForm from "../components/AuthForm.jsx";

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Where the user was trying to go before being sent here (see ProtectedRoute).
  const destination = location.state?.from?.pathname ?? "/play";

  if (user) {
    return <Navigate to={destination} replace />;
  }

  async function handleLogin(username, password) {
    await login(username, password);
    navigate(destination, { replace: true });
  }

  return (
    <AuthForm
      title="Welcome back!"
      subtitle="Ready to test your football knowledge?"
      submitLabel="Kick off"
      onSubmit={handleLogin}
      footer={
        <Link to="/register" state={location.state} className="press inline-block p-2 hover:underline">
          Create account
        </Link>
      }
    />
  );
}
