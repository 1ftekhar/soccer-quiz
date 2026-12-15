// The app's layout (nav bar + page area) and its routes (which URL shows which page).
import { Route, Routes, useLocation } from "react-router";

import NavBar from "./components/NavBar.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import HomePage from "./pages/HomePage.jsx";
import LeaderboardPage from "./pages/LeaderboardPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import PlayPage from "./pages/PlayPage.jsx";
import QuizPage from "./pages/QuizPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import ResultsPage from "./pages/ResultsPage.jsx";

// Screens that stand on their own, with no navigation around them.
const FULL_SCREEN = ["/login", "/register"];

export default function App() {
  const { pathname } = useLocation();
  const fullScreen = FULL_SCREEN.includes(pathname);

  return (
    <div className="min-h-screen">
      {!fullScreen && <NavBar />}
      <main className="mx-auto max-w-3xl px-4 py-8">
        <Routes>
          {/* Public pages */}
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />

          {/* Logged-in only */}
          <Route
            path="/play"
            element={
              <ProtectedRoute>
                <PlayPage />
              </ProtectedRoute>
            }
          />
          {/* ":quizId" is a URL parameter, read with useParams() */}
          <Route
            path="/quiz/:quizId"
            element={
              <ProtectedRoute>
                <QuizPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/quiz/:quizId/results"
            element={
              <ProtectedRoute>
                <ResultsPage />
              </ProtectedRoute>
            }
          />

          {/* "*" matches any URL not listed above. */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </div>
  );
}
