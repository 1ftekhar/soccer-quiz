// The bar above each question: progress, level, streak and score.
import LevelBadge from "./LevelBadge.jsx";

// Same rule as the backend's quiz_engine.py: 3 correct in a row to level up.
const STREAK_TO_LEVEL_UP = 3;

export default function QuizStatus({ quiz, questionNumber }) {
  // Based on answers the server has counted, so it's right before and after answering.
  const progress = (quiz.questions_answered / quiz.total_questions) * 100;
  const canLevelUp = quiz.current_level !== "hard";

  return (
    <div className="rounded-xl bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <span className="font-medium text-slate-700">
          Question {questionNumber} of {quiz.total_questions}
        </span>
        <div className="flex items-center gap-3">
          <LevelBadge level={quiz.current_level} />
          <span className="font-semibold text-pitch-800">⭐ {quiz.score} pts</span>
        </div>
      </div>

      {/* Progress bar: the inner bar's width is the share of questions done. */}
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full bg-pitch-600 transition-all" style={{ width: `${progress}%` }} />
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
