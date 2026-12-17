// A level shown as signal bars: one lit for easy, two for medium, three for
// hard, with the level's name. "dark" is for the pitch header, "light" for cards.
// named={false}: the bars only, with the name kept for screen readers.
// small: the name in small text (the Table's rows).
import { AnimatePresence, motion } from "motion/react";

const LEVELS = ["easy", "medium", "hard"];

export default function LevelBars({ level, tone = "dark", named = true, small = false, className = "" }) {
  const lit = LEVELS.indexOf(level) + 1;
  const unlit = tone === "dark" ? "rgba(255,255,255,0.35)" : "#E8DDD3";
  return (
    <span className={`flex items-center gap-1.5 ${className}`}>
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
            animate={{ fill: i < lit ? "#D9826F" : unlit }}
            transition={{ duration: 0.3 }}
          />
        ))}
      </svg>
      {!named && <span className="sr-only">Level: {level}</span>}
      {/* key={level}: a new level slides its name in. */}
      <AnimatePresence mode="wait" initial={false}>
        {named && (
        <motion.span
          key={level}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          className={`font-label font-medium uppercase ${small ? "text-[10px] tracking-[0.1em] opacity-70" : "text-xs tracking-[0.14em]"}`}
        >
          <span className="sr-only">Level: </span>
          {level}
        </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
