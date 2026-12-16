// One question with its four options, stacked. Each option wears a shirt
// number (7, 9, 10, 11), like a team sheet.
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

function Option({ letter, text, state, disabled, onClick }) {
  const fill = FILL[state];
  const marked = state === "goal" || state === "right" || state === "wrong";

  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      // A wrong answer shakes: x moves through these positions in 0.4 s.
      animate={{ x: state === "wrong" ? [0, -8, 8, -6, 6, 0] : 0 }}
      transition={{ duration: 0.4 }}
      className={`relative flex min-h-16 w-full items-center gap-3.5 overflow-hidden rounded-2xl border bg-white py-3.5 pr-3 pl-4 text-left transition-opacity ${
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
      <span
        aria-hidden="true"
        className={`relative w-7 shrink-0 text-center font-score text-[26px] leading-none ${
          fill ? "text-white/80" : "text-teal-600"
        }`}
      >
        {SHIRTS[letter]}
      </span>
      <span className="relative flex-1 font-label text-[15px] leading-snug font-medium tracking-wide uppercase">
        <span className="sr-only">Option {letter}: </span>
        {text}
      </span>
      {/* The mark on the empty right-hand side of the box, popping in with a spring. */}
      {marked && (
        <motion.span
          aria-hidden="true"
          initial={{ scale: 0, rotate: state === "wrong" ? -30 : -8 }}
          animate={{ scale: 1, rotate: state === "wrong" ? 10 : 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 14, delay: 0.15 }}
          className="relative shrink-0"
        >
          {state === "goal" && <span className="font-score text-[26px] leading-none tracking-wide">Goal!</span>}
          {state === "right" && (
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white">
              <Icon name="check" className="h-4 w-4 text-right" />
            </span>
          )}
          {/* A referee's yellow card. */}
          {state === "wrong" && <span className="block h-7 w-5 rounded-[3px] bg-card shadow" />}
        </motion.span>
      )}
      {marked && (
        <span className="sr-only">
          {state === "goal" ? "(your answer, correct)" : state === "right" ? "(correct answer)" : "(your answer, wrong)"}
        </span>
      )}
    </motion.button>
  );
}

export default function QuestionCard({ question, chosen, result, submitting, onAnswer }) {
  return (
    // The question at the top, the answers pushed down to the bottom of the
    // screen (mt-auto), where a thumb can reach them.
    <div className="flex flex-1 flex-col">
      <h2 className="font-serif text-[clamp(23px,3.6dvh,29px)] leading-[1.18] font-semibold tracking-[-0.01em]">{question.text}</h2>
      <ul className="mt-auto space-y-3 pt-5">
        {Object.entries(question.options).map(([letter, text]) => (
          <li key={letter}>
            <Option
              letter={letter}
              text={text}
              state={optionState(letter, chosen, result)}
              disabled={submitting || result !== null}
              onClick={() => onAnswer(letter)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
