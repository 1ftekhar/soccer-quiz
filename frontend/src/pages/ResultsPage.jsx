// The end of a quiz: score, correct answers, and levels reached.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";

import { api } from "../api.js";
import LevelBadge from "../components/LevelBadge.jsx";

// A timed quiz has no maximum score, so the headline follows accuracy instead.
function headline(correct, answered) {
  if (answered === 0) return "Time's up! ⏱";
  const accuracy = correct / answered;
  if (accuracy === 1) return "Flawless! 🏆";
  if (accuracy >= 0.8) return "Brilliant! 🔥";
  if (accuracy >= 0.5) return "Good game! 👏";
  return "Keep practising! 💪";
}

function Stat({ label, children }) {
  return (
    <div className="rounded-lg bg-pitch-50 p-4">
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 text-2xl font-bold text-pitch-900">{children}</dd>
    </div>
  );
}

export default function ResultsPage() {
  const { quizId } = useParams();
  const [quiz, setQuiz] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let ignore = false;
    api(`/quizzes/${quizId}`)
      .then((data) => {
        if (!ignore) setQuiz(data);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [quizId]);

  if (error) return <p className="rounded-md bg-red-50 p-3 text-red-700">{error}</p>;
  if (!quiz) return <p className="text-slate-500">Loading results…</p>;

  if (quiz.status !== "finished") {
    return (
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <p>This quiz isn't finished yet.</p>
        <Link to={`/quiz/${quizId}`} className="mt-4 inline-block font-medium text-pitch-700 underline">
          Carry on playing
        </Link>
      </div>
    );
  }

  return (
    <section className="rounded-xl bg-white p-8 text-center shadow-sm">
      <h1 className="text-3xl font-bold text-pitch-900">
        {headline(quiz.correct_answers, quiz.questions_answered)}
      </h1>
      <p className="mt-2 text-6xl font-extrabold text-pitch-700">{quiz.score}</p>
      <p className="text-slate-500">points</p>

      <dl className="mt-8 grid gap-3 sm:grid-cols-3">
        <Stat label="Correct answers">
          {quiz.correct_answers} / {quiz.questions_answered}
        </Stat>
        <Stat label="Highest level">
          <LevelBadge level={quiz.highest_level} />
        </Stat>
        <Stat label="Finished on">
          <LevelBadge level={quiz.current_level} />
        </Stat>
      </dl>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/play" className="rounded-md bg-pitch-700 px-5 py-2.5 font-semibold text-white hover:bg-pitch-800">
          Play again
        </Link>
        <Link
          // Opens the leaderboard for the category just played.
          to={quiz.team_id ? `/leaderboard?team_id=${quiz.team_id}` : `/leaderboard?league_id=${quiz.league_id}`}
          className="rounded-md border border-pitch-700 px-5 py-2.5 font-semibold text-pitch-700 hover:bg-pitch-100"
        >
          See the leaderboard
        </Link>
      </div>
    </section>
  );
}
