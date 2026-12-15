// The top of the quiz screen, as a matchday broadcast: a pitch header with a
// TV score bug (category · clock · points; after an answer the category
// briefly becomes "Goal! +1s" or a yellow card), "MATCHDAY 07" with a small level
// badge, then a time bar with a ball rolling along it, and the streak.
import { AnimatePresence, motion } from "motion/react";

import { formatClock } from "../useCountdown.js";
import CountUp from "./CountUp.jsx";
import PitchHeader from "./PitchHeader.jsx";
import ScoreBug from "./ScoreBug.jsx";
import { Icon } from "./ui.jsx";

// Same rule as the backend's quiz_engine.py.
const STREAK_TO_LEVEL_UP = 3;
const LEVELS = ["easy", "medium", "hard"];
// The time bar is full at the starting 90 seconds (bonus seconds keep it full).
const FULL_MS = 90_000;

// Signal bars: one lit for easy, two for medium, three for hard.
function LevelBadge({ level }) {
  const lit = LEVELS.indexOf(level) + 1;
  return (
    <span className="flex items-center gap-1.5 rounded-full bg-white/15 py-1 pr-3 pl-2.5">
      <svg width="16" height="14" viewBox="0 0 16 14" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <motion.rect
            key={i}
            x={i * 6}
            y={10 - i * 4}
            width="4"
            height={4 + i * 4}
            rx="1"
            // The colour fades between lit and unlit when the level changes.
            animate={{ fill: i < lit ? "#D9826F" : "rgba(255,255,255,0.35)" }}
            transition={{ duration: 0.3 }}
          />
        ))}
      </svg>
      {/* key={level}: a new level slides its name in. */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={level}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          className="font-label text-xs font-medium tracking-[0.14em] uppercase"
        >
          <span className="sr-only">Level: </span>
          {level}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

// A small football, drawn in SVG: a white circle with dark patches.
function Ball() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4 drop-shadow" aria-hidden="true">
      <circle cx="10" cy="10" r="9" fill="white" stroke="#102C2F" strokeWidth="1.2" />
      <path d="M10 6.2l3.1 2.3-1.2 3.6H8.1L6.9 8.5z" fill="#102C2F" />
      <path
        d="M10 1v5.2M13.1 8.5l4.8-1.6M11.9 12.1l2.9 4.2M8.1 12.1l-2.9 4.2M6.9 8.5L2.1 6.9"
        stroke="#102C2F"
        strokeWidth="1.1"
      />
    </svg>
  );
}

// What the first part of the score bug says right after an answer.
function feedbackSegment(result) {
  const seconds = result.seconds_change > 0 ? "+1s" : result.seconds_change < 0 ? "−1s" : "";
  if (result.is_correct) {
    const text = result.level_change === "up" ? "Level up!" : "Goal!";
    return { label: `${text} ${seconds}`.trim(), tone: "right" };
  }
  return { label: `Yellow card ${seconds}`.trim(), tone: "card" };
}

export default function QuizStatus({ quiz, categoryName, questionNumber, msLeft, result, onLeave }) {
  const runningOut = msLeft <= 10_000;
  const share = Math.min(msLeft / FULL_MS, 1);
  const canLevelUp = quiz.current_level !== "hard";

  return (
    <>
      <PitchHeader markings="box" className="pb-5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onLeave}
            aria-label="Leave quiz"
            className="press flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>

          <div className={`min-w-0 ${runningOut ? "animate-urgent" : ""}`}>
            <ScoreBug
              segments={[
                result ? feedbackSegment(result) : { label: categoryName ?? "Quiz" },
                { value: formatClock(msLeft), tone: runningOut ? "wrong" : "coral" },
                { value: <CountUp value={quiz.score} />, tone: "dark" },
              ]}
            />
            {/* In words, for screen readers (the bug is visual). role="status"
                reads out each answer's result as soon as it arrives. */}
            <span role="timer" className="sr-only">
              {Math.ceil(msLeft / 1000)} seconds left, {quiz.score} points
            </span>
            <span role="status" className="sr-only">
              {result && (result.is_correct ? "Correct! " : "Wrong. ") + feedbackSegment(result).label}
            </span>
          </div>
        </div>

        <div className="mt-6 flex items-end justify-between gap-3">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={questionNumber}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="font-score text-[40px] leading-none tracking-wide"
            >
              Matchday {String(questionNumber).padStart(2, "0")}
            </motion.p>
          </AnimatePresence>
          <LevelBadge level={quiz.current_level} />
        </div>
      </PitchHeader>

      {/* The time bar, edge to edge under the pitch, with the ball rolling along it. */}
      <div className="relative -mx-5 h-1.5 bg-sand" aria-hidden="true">
        <div
          className={`h-full transition-[width,background-color] duration-300 ease-linear ${
            runningOut ? "bg-wrong" : "bg-coral-500"
          }`}
          style={{ width: `${share * 100}%` }}
        />
        <span
          className="absolute top-1/2 transition-[left] duration-300 ease-linear"
          // The ball turns as the clock runs, so it looks like it's rolling.
          style={{ left: `calc(${share * 100}% - 8px)`, transform: `translateY(-50%) rotate(${msLeft / 25}deg)` }}
        >
          <Ball />
        </span>
      </div>

      <div className="mt-5 flex h-4 items-center gap-1.5">
        {canLevelUp ? (
          <>
            {Array.from({ length: STREAK_TO_LEVEL_UP }, (_, i) => (
              <span
                key={i}
                className={`h-2 w-2 rounded-full transition-colors duration-300 ${i < quiz.streak ? "bg-coral-500" : "bg-sand"}`}
              />
            ))}
            <span className="ml-1 font-label text-[11px] tracking-[0.14em] text-muted uppercase">
              {STREAK_TO_LEVEL_UP - quiz.streak} to level up
            </span>
          </>
        ) : (
          <span className="font-label text-[11px] tracking-[0.14em] text-muted uppercase">Top level</span>
        )}
      </div>
    </>
  );
}
