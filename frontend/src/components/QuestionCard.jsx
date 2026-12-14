// One question with its four options.
// Before answering: the options are buttons.
// After answering (`result` is set): the right option turns green, a wrong
// choice turns red, and the buttons are disabled.
import LevelBadge from "./LevelBadge.jsx";

function optionClass(letter, chosen, result) {
  const base = "flex w-full items-center gap-3 rounded-lg border-2 px-4 py-3 text-left transition-colors";
  if (!result) {
    return `${base} border-slate-200 bg-white hover:border-pitch-600 hover:bg-pitch-50 disabled:opacity-60`;
  }
  if (letter === result.correct_option) return `${base} border-green-600 bg-green-50`;
  if (letter === chosen) return `${base} border-red-500 bg-red-50`;
  return `${base} border-slate-200 bg-white opacity-50`;
}

export default function QuestionCard({ question, chosen, result, submitting, onAnswer }) {
  return (
    <div className="rounded-xl bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-xl font-semibold text-slate-800">{question.text}</h2>
        <LevelBadge level={question.difficulty} />
      </div>

      <ul className="mt-6 space-y-3">
        {Object.entries(question.options).map(([letter, text]) => (
          <li key={letter}>
            <button
              type="button"
              onClick={() => onAnswer(letter)}
              disabled={submitting || result !== null}
              className={optionClass(letter, chosen, result)}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 font-bold text-slate-600">
                {letter}
              </span>
              <span>{text}</span>
              {result && letter === result.correct_option && <span className="ml-auto">✅</span>}
              {result && letter === chosen && !result.is_correct && <span className="ml-auto">❌</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
