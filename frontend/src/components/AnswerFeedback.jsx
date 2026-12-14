// Shown after answering: right or wrong, points earned, any level change,
// and the button to continue.
export default function AnswerFeedback({ result, onNext }) {
  const finished = result.next_question === null;

  return (
    <div
      role="status"
      className={`rounded-xl p-5 shadow-sm ${result.is_correct ? "bg-green-50 text-green-900" : "bg-red-50 text-red-900"}`}
    >
      <p className="text-lg font-semibold">
        {result.is_correct
          ? `Correct! +${result.points_earned} ${result.points_earned === 1 ? "point" : "points"}`
          : `Not quite. The answer was ${result.correct_option}.`}
      </p>

      {result.level_change === "up" && (
        <p className="mt-1">⬆️ Level up! Questions are now {result.quiz.current_level}.</p>
      )}
      {result.level_change === "down" && (
        <p className="mt-1">⬇️ Back down to {result.quiz.current_level}.</p>
      )}

      <button
        type="button"
        onClick={onNext}
        autoFocus // so pressing Enter moves on
        className="mt-4 rounded-md bg-pitch-700 px-5 py-2 font-semibold text-white hover:bg-pitch-800"
      >
        {finished ? "See results" : "Next question →"}
      </button>
    </div>
  );
}
