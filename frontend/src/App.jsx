// The app's layout (page area + bottom tab bar) and its routes (which URL shows which page).
import { Route, Routes } from "react-router";

import ProtectedRoute from "./components/ProtectedRoute.jsx";
import TabBar from "./components/TabBar.jsx";
import WakingUp from "./components/WakingUp.jsx";
import HomePage from "./pages/HomePage.jsx";
import LeaderboardPage from "./pages/LeaderboardPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import PlayHomePage from "./pages/PlayHomePage.jsx";
import PlayPage from "./pages/PlayPage.jsx";
import QuizPage from "./pages/QuizPage.jsx";
import ResultsPage from "./pages/ResultsPage.jsx";
import StartPage from "./pages/StartPage.jsx";

export default function App() {
  return (
    <div className="min-h-screen">
      {/* pb-32: room at the bottom, so the tab bar never covers the last item. */}
      <main className="mx-auto max-w-xl px-5 pt-8 pb-32">
<Routes>
              {/* Public pages */}
              <Route path="/" element={<HomePage />} />
              <Route path="/login" element={<StartPage />} />
              <Route
                path="/register"
                element={<StartPage openForm="signup" />}
              />
              <Route path="/leaderboard" element={<LeaderboardPage />} />

              {/* Logged-in only */}
              <Route
                path="/play"
                element={
                  <ProtectedRoute>
                    <PlayHomePage />
                  </ProtectedRoute>
                }
              />
              {/* The league and club picker, opened from the Play home page. */}
              <Route
                path="/play/pick"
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
      <TabBar />
      <WakingUp />
    </div>
  );
}
