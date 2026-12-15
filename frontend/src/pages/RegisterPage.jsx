import { Link, Navigate, useLocation, useNavigate } from "react-router";

import { useAuth } from "../AuthContext.jsx";
import AuthForm from "../components/AuthForm.jsx";

export default function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const destination = location.state?.from?.pathname ?? "/play";

  if (user) {
    return <Navigate to={destination} replace />;
  }

  async function handleRegister(username, password) {
    await register(username, password);
    navigate(destination, { replace: true });
  }

  return (
    <AuthForm
      title="Join the squad"
      subtitle="Create an account to save your scores."
      submitLabel="Create account"
      onSubmit={handleRegister}
      validate
      footer={
        <Link to="/login" state={location.state} className="press inline-block p-2 hover:underline">
          I already have an account
        </Link>
      }
    />
  );
}
