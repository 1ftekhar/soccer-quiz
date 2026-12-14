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
      title="Create an account"
      submitLabel="Sign up"
      onSubmit={handleRegister}
      validate
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" state={location.state} className="font-medium text-pitch-700 underline">
            Log in
          </Link>
        </>
      }
    />
  );
}
