// After answering, a panel slides up from the bottom (where your thumb is):
// right or wrong, points and seconds won or lost, any level change, and the
// button to carry on.
import { motion } from "motion/react";

import { Button, Icon } from "./ui.jsx";

function Pill({ className, children }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${className}`}>{children}</span>;
}

export default function AnswerFeedback({ question, result, onNext }) {
  const finished = result.next_question === null;
  const correct = result.is_correct;
  const levelChange = result.level_change; // "up", "down" or null

  return (
    <motion.div
      role="status"
      initial={{ y: "100%" }}
      animate={{ y: 0 }}
      exit={{ y: "100%" }}
      transition={{ type: "spring", stiffness: 380, damping: 34 }}
      className="fixed inset-x-0 bottom-0 z-30"
    >
      <div className="mx-auto max-w-md rounded-t-[28px] bg-white px-6 pt-5 pb-6 shadow-[0_-8px_30px_rgb(29_77_82/0.12)]">
        <div className="flex items-center justify-between gap-3">
          <p className={`font-serif text-[26px] leading-none ${correct ? "text-right" : "text-wrong"}`}>
            {correct ? "Correct!" : "Not quite"}
          </p>
          <span className="flex gap-1.5">
            {correct && (
              <Pill className="bg-teal-50 text-teal-700">
                +{result.points_earned} {result.points_earned === 1 ? "pt" : "pts"}
              </Pill>
            )}
            {result.seconds_change !== 0 && (
              <Pill className={correct ? "bg-teal-50 text-right" : "bg-coral-100 text-wrong"}>
                {result.seconds_change > 0 ? "+1s" : "−1s"}
              </Pill>
            )}
          </span>
        </div>

        {!correct && (
          <p className="mt-2 text-sm text-muted">
            The answer was <span className="font-semibold text-ink">{question.options[result.correct_option]}</span>.
          </p>
        )}

        {levelChange && (
          <motion.p
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 400, damping: 14, delay: 0.15 }}
            className={`mt-3 flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ${
              levelChange === "up" ? "bg-coral-100 text-coral-700" : "bg-sand/60 text-muted"
            }`}
          >
            <Icon name={levelChange === "up" ? "arrowUp" : "arrowDown"} className="h-4 w-4" />
            {levelChange === "up"
              ? `Level up! Questions are now ${result.quiz.current_level}.`
              : `Back down to ${result.quiz.current_level}.`}
          </motion.p>
        )}

        {/* autoFocus: pressing Enter moves on. */}
        <Button onClick={onNext} variant={finished ? "accent" : "primary"} className="mt-5" autoFocus>
          {finished ? "See results" : "Next question"}
        </Button>
      </div>
    </motion.div>
  );
}
