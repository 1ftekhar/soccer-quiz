// The bar above each question: the clock, level, streak and score.
import { formatClock } from "../useCountdown.js";
import LevelBadge from "./LevelBadge.jsx";

// Same rules as the backend's quiz_engine.py.
const STREAK_TO_LEVEL_UP = 3;
const START_MS = 90_000;

export default function QuizStatus({ quiz, questionNumber, msLeft }) {
  // The bar shows time left. Bonus seconds can take it past 90 s, so cap it at full.
  const timeShare = Math.min(msLeft / START_MS, 1) * 100;
  const runningOut = msLeft <= 10_000;
  const canLevelUp = quiz.current_level !== "hard";

  return (
    <div className="rounded-xl bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <span className="font-medium text-slate-700">Question {questionNumber}</span>
        <span
          className={`text-2xl font-bold tabular-nums ${runningOut ? "text-red-600" : "text-pitch-800"}`}
          aria-label={`${Math.ceil(msLeft / 1000)} seconds left`}
        >
          ⏱ {formatClock(msLeft)}
        </span>
        <div className="flex items-center gap-3">
          <LevelBadge level={quiz.current_level} />
          <span className="font-semibold text-pitch-800">⭐ {quiz.score} pts</span>
        </div>
      </div>

      {/* Time bar: the inner bar's width is the share of 90 seconds left. */}
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full transition-all ${runningOut ? "bg-red-500" : "bg-pitch-600"}`}
          style={{ width: `${timeShare}%` }}
        />
      </div>

      {canLevelUp && (
        <p className="mt-3 text-xs text-slate-500" aria-label={`Streak ${quiz.streak} of ${STREAK_TO_LEVEL_UP}`}>
          Streak{" "}
          {Array.from({ length: STREAK_TO_LEVEL_UP }, (_, i) => (
            <span key={i} className={i < quiz.streak ? "text-amber-500" : "text-slate-300"}>
              ●
            </span>
          ))}{" "}
          {STREAK_TO_LEVEL_UP - quiz.streak} more correct to level up
        </p>
      )}
    </div>
  );
}
