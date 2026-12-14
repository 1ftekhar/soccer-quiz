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
      title="Log in"
      submitLabel="Log in"
      onSubmit={handleLogin}
      footer={
        <>
          New here?{" "}
          <Link to="/register" state={location.state} className="font-medium text-pitch-700 underline">
            Create an account
          </Link>
        </>
      }
    />
  );
}
