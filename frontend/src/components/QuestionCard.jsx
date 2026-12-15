// One question with its four options, in a 2 × 2 grid.
//
// Each option moves through these states:
//   idle -> chosen (tapped, waiting for the server: fills with teal)
//        -> right (green, with a tick that pops in)
//        -> wrong (red, shakes, with a cross)
//        -> faded (the options that weren't involved)
// The colours come from the server's reply: the browser never knows the
// answer before you've chosen.
import { motion } from "motion/react";

import { Icon } from "./ui.jsx";

function optionState(letter, chosen, result) {
  if (!result) return letter === chosen ? "chosen" : "idle";
  if (letter === result.correct_option) return "right";
  if (letter === chosen) return "wrong";
  return "faded";
}

const FILL = { chosen: "bg-teal-700", right: "bg-right", wrong: "bg-wrong" };

function Option({ letter, text, state, disabled, onClick }) {
  const fill = FILL[state];
  const marked = state === "right" || state === "wrong";

  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.95 }}
      // A wrong answer shakes: x moves through these positions in 0.4 s.
      animate={{ x: state === "wrong" ? [0, -8, 8, -6, 6, 0] : 0 }}
      transition={{ duration: 0.4 }}
      className={`relative flex h-full min-h-28 w-full flex-col items-start justify-between gap-3 overflow-hidden rounded-3xl bg-white p-4 text-left shadow-[0_2px_12px_rgb(29_77_82/0.06)] transition-opacity ${
        state === "faded" ? "opacity-45" : ""
      } ${fill ? "text-white" : ""}`}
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
      <span className="relative flex w-full items-center justify-between">
        <span
          className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${
            fill ? "bg-white/20" : "bg-teal-50 text-teal-700"
          }`}
        >
          {letter}
        </span>
        {marked && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 500, damping: 14, delay: 0.2 }}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white"
          >
            <Icon
              name={state === "right" ? "check" : "close"}
              className={`h-4 w-4 ${state === "right" ? "text-right" : "text-wrong"}`}
            />
          </motion.span>
        )}
      </span>
      <span className="relative text-[15px] leading-snug font-medium">{text}</span>
      {marked && <span className="sr-only">{state === "right" ? "(correct answer)" : "(your answer, wrong)"}</span>}
    </motion.button>
  );
}

export default function QuestionCard({ question, chosen, result, submitting, onAnswer }) {
  return (
    <div>
      <h2 className="font-serif text-[26px] leading-snug">{question.text}</h2>
      <ul className="mt-6 grid grid-cols-2 gap-3">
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
