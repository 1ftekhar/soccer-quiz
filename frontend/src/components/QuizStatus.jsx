// The top of the quiz screen: a leave button, the clock, the score, a time
// bar made of segments, the question number, the level and the streak.
import { AnimatePresence, motion } from "motion/react";

import { formatClock } from "../useCountdown.js";
import CountUp from "./CountUp.jsx";
import LevelBadge from "./LevelBadge.jsx";
import { Icon } from "./ui.jsx";

// Same rule as the backend's quiz_engine.py.
const STREAK_TO_LEVEL_UP = 3;
// The time bar: one segment per 5 seconds of the starting 90.
const SEGMENT_MS = 5_000;
const SEGMENTS = 18;

export default function QuizStatus({ quiz, questionNumber, msLeft, timeChange, onLeave }) {
  const runningOut = msLeft <= 10_000;
  // Bonus seconds can take the clock past 90 s: the bar just stays full.
  const filled = Math.min(Math.ceil(msLeft / SEGMENT_MS), SEGMENTS);
  const canLevelUp = quiz.current_level !== "hard";

  return (
    <div>
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onLeave}
          aria-label="Leave quiz"
          className="press flex h-10 w-10 items-center justify-center rounded-full bg-white text-muted shadow-sm"
        >
          <Icon name="close" />
        </button>

        <div className="relative">
          <span
            role="timer"
            aria-label={`${Math.ceil(msLeft / 1000)} seconds left`}
            className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-lg font-semibold text-white tabular-nums transition-colors ${
              runningOut ? "animate-urgent bg-wrong" : "bg-coral-500"
            }`}
          >
            <Icon name="clock" className="h-4.5 w-4.5" />
            {formatClock(msLeft)}
          </span>
          {/* "+1s" or "−1s" floats up from the clock after each answer. */}
          <AnimatePresence>
            {timeChange && (
              <motion.span
                key={timeChange.key}
                initial={{ opacity: 0, y: 0 }}
                animate={{ opacity: [0, 1, 1, 0], y: -30 }}
                transition={{ duration: 1.3, ease: "easeOut" }}
                className={`pointer-events-none absolute inset-x-0 top-0 text-center text-sm font-bold ${
                  timeChange.seconds > 0 ? "text-right" : "text-wrong"
                }`}
              >
                {timeChange.seconds > 0 ? "+1s" : "−1s"}
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <span
          aria-label={`${quiz.score} points`}
          className="flex items-center gap-1.5 rounded-full bg-white px-4 py-2 font-semibold text-teal-700 shadow-sm"
        >
          <Icon name="star" className="h-4.5 w-4.5 text-coral-500" />
          <CountUp value={quiz.score} />
        </span>
      </div>

      <div className="mt-4 flex gap-1" aria-hidden="true">
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <span
            key={i}
            className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${
              i < filled ? (runningOut ? "bg-wrong" : "bg-teal-700") : "bg-sand"
            }`}
          />
        ))}
      </div>

      <div className="mt-6 flex items-center justify-between">
        <span className="text-xs font-semibold tracking-wider text-muted uppercase">
          Question {String(questionNumber).padStart(2, "0")}
        </span>
        <span className="flex items-center gap-2.5">
          {canLevelUp && (
            <span className="flex gap-1" aria-label={`Streak ${quiz.streak} of ${STREAK_TO_LEVEL_UP} to level up`}>
              {Array.from({ length: STREAK_TO_LEVEL_UP }, (_, i) => (
                <span
                  key={i}
                  className={`h-2 w-2 rounded-full transition-colors duration-300 ${i < quiz.streak ? "bg-coral-500" : "bg-sand"}`}
                />
              ))}
            </span>
          )}
          <LevelBadge level={quiz.current_level} />
        </span>
      </div>
    </div>
  );
}
