// A number that counts up (or down) to its new value instead of jumping,
// e.g. the score going from 4 to 6.
import { animate } from "motion/react";
import { useEffect, useRef, useState } from "react";

const prefersLessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// `from`: where to start counting on first show (e.g. 0 on the results page).
// `delay`: seconds to wait first, so a row of numbers can count one after another.
// `suffix`: text after the number, like "%".
export default function CountUp({ value, from = value, duration = 0.6, delay = 0, suffix = "" }) {
  const [shown, setShown] = useState(from);
  // The number on screen right now. A ref, not state: reading it doesn't need a re-render.
  const shownRef = useRef(from);

  useEffect(() => {
    function show(number) {
      shownRef.current = number;
      setShown(number);
    }
    if (shownRef.current === value) return;
    if (prefersLessMotion()) {
      show(value);
      return;
    }
    // animate() moves a plain number from A to B, calling onUpdate on every frame.
    const controls = animate(shownRef.current, value, {
      duration,
      delay,
      ease: "easeOut",
      onUpdate: (number) => show(Math.round(number)),
    });
    return () => controls.stop(); // a newer value arrived, or the page closed
  }, [value, duration, delay]);

  return (
    <span className="tabular-nums">
      {shown}
      {suffix}
    </span>
  );
}
