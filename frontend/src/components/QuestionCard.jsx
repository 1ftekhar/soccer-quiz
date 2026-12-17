// One question with its four options as cards, two per row. Each card wears a
// shirt number (7, 9, 10, 11) on a slanted tab, like the score bug.
//
// Each option moves through these states:
//   idle -> chosen (tapped, waiting for the server: fills with teal)
//        -> goal  (you picked the right answer: green, "GOAL!" pops in on the right)
//        -> right (the right answer, when you picked another: green, with a tick)
//        -> wrong (your pick, when wrong: red, shakes, with a yellow card)
//        -> faded (the options that weren't involved)
// The colours come from the server's reply: the browser never knows the
// answer before you've chosen.
import { motion } from "motion/react";

import { Icon } from "./ui.jsx";

function optionState(letter, chosen, result) {
  if (!result) return letter === chosen ? "chosen" : "idle";
  if (letter === result.correct_option) return letter === chosen ? "goal" : "right";
  if (letter === chosen) return "wrong";
  return "faded";
}

const FILL = { chosen: "bg-teal-700", goal: "bg-right", right: "bg-right", wrong: "bg-wrong" };
// The shirt numbers shown instead of A–D (the API still uses the letters).
const SHIRTS = { A: 7, B: 9, C: 10, D: 11 };

// Answers made only of numbers (years, seasons like 2016–17, totals): shown
// big and centred in scoreboard digits. All four must be numbers, so the
// cards always match each other.
const NUMBER = /^[\d\s.,:–+%-]+$/;
export function allNumbers(options) {
  return Object.values(options).every((text) => NUMBER.test(text));
}

function Option({ letter, text, state, disabled, number = false, onClick }) {
  const fill = FILL[state];
  const marked = state === "goal" || state === "right" || state === "wrong";

  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.96 }}
      // A wrong answer shakes: x moves through these positions in 0.4 s.
      animate={{ x: state === "wrong" ? [0, -8, 8, -6, 6, 0] : 0 }}
      transition={{ duration: 0.4 }}
      className={`relative flex h-full min-h-[104px] w-full flex-col overflow-hidden rounded-2xl border bg-white text-left transition-opacity ${
        state === "faded" ? "opacity-45" : ""
      } ${fill ? "border-transparent text-white" : "border-sand enabled:hover:border-teal-100"}`}
    >
      {/* The colour sweeps in from the left (scaleX grows from 0, anchored at the left edge). */}
      {fill && (
        <motion.span
          aria-hidden="true"
          className={`absolute inset-0 origin-left transition-colors duration-300 ${fill}`}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
        />
      )}
      <span className="relative flex items-start justify-between">
        {/* The shirt number on a slanted tab, like the score bug. */}
        <span
          aria-hidden="true"
          className={`py-1 pr-5 pl-3 font-score text-[19px] leading-none tracking-wide [clip-path:polygon(0_0,100%_0,78%_100%,0_100%)] ${
            fill ? "bg-white/25 text-white" : "bg-coral-500 text-white"
          }`}
        >
          {SHIRTS[letter]}
        </span>
        {/* The mark in the top-right corner, popping in with a spring. */}
        {marked && (
          <motion.span
            aria-hidden="true"
            initial={{ scale: 0, rotate: state === "wrong" ? -30 : -8 }}
            animate={{ scale: 1, rotate: state === "wrong" ? 10 : 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 14, delay: 0.15 }}
            className="mt-1.5 mr-2 shrink-0"
          >
            {state === "goal" && <span className="font-score text-[20px] leading-none tracking-wide">Goal!</span>}
            {state === "right" && (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white">
                <Icon name="check" className="h-3.5 w-3.5 text-right" />
              </span>
            )}
            {/* A referee's yellow card. */}
            {state === "wrong" && <span className="block h-6 w-4 rounded-[3px] bg-card shadow" />}
          </motion.span>
        )}
      </span>
      <span
        className={`relative flex flex-1 items-center px-3 pt-2 pb-3 ${
          number
            ? "justify-center font-score text-[clamp(28px,8.5vw,36px)] leading-none tracking-wide"
            : "font-label text-[18px] leading-[1.15] font-medium tracking-wide uppercase"
        }`}
      >
        <span className="sr-only">Option {letter}: </span>
        {text}
      </span>
      {marked && (
        <span className="sr-only">
          {state === "goal" ? "(your answer, correct)" : state === "right" ? "(correct answer)" : "(your answer, wrong)"}
        </span>
      )}
    </motion.button>
  );
}

export default function QuestionCard({ question, chosen, result, submitting, onAnswer }) {
  const number = allNumbers(question.options);
  return (
    // The question, with the answers straight underneath it.
    <div className="flex flex-1 flex-col">
      <h2 className="font-serif text-[clamp(23px,3.6dvh,29px)] leading-[1.18] font-semibold tracking-[-0.01em]">{question.text}</h2>
      <ul className="mt-6 grid grid-cols-2 gap-3">
        {Object.entries(question.options).map(([letter, text], i) => (
          // The cards are dealt one after another, each popping in with a spring.
          <motion.li
            key={letter}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 420, damping: 22, delay: 0.1 + i * 0.07 }}
          >
            <Option
              letter={letter}
              text={text}
              state={optionState(letter, chosen, result)}
              disabled={submitting || result !== null}
              number={number}
              onClick={() => onAnswer(letter)}
            />
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
