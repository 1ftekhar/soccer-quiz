// The Extra Time wordmark, styled like a TV score bug: EXTRA on a white
// slanted bar, TIME on a coral one, and the big ball with its clock ring
// where they meet.
//
// With `intro`, it builds itself: the ball bounces in from the left edge of
// the screen, then EXTRA and TIME slide out from behind it.
import { motion } from "motion/react";

import Logo, { APP_NAME } from "./Logo.jsx";

// The ball's entrance, as keyframes. x: how far left of its place it is (it
// slows as it arrives: easeOut). y: how high it is (0 = on the ground).
// times: when each y keyframe is reached (0 = start, 1 = end). ease: falling
// speeds up (easeIn), rising slows down (easeOut), like a real bounce.
const BOUNCE = {
  duration: 1.3,
  x: -340,
  y: [-90, 0, -52, 0, -18, 0, -5, 0],
  times: [0, 0.42, 0.58, 0.72, 0.82, 0.9, 0.95, 1],
  ease: ["easeIn", "easeOut", "easeIn", "easeOut", "easeIn", "easeOut", "easeIn"],
};

// The bars wait for the ball to land, then slide out from behind it.
function slideOut(from, delay) {
  return {
    initial: { x: from, opacity: 0 },
    animate: { x: 0, opacity: 1 },
    transition: { duration: 0.5, delay, ease: [0.2, 0.8, 0.2, 1] },
  };
}

// One bar of the score bug. The slant is cut with clip-path.
function Bar({ text, className, clip, padding, motionProps }) {
  return (
    <motion.span
      {...motionProps}
      className={`font-score text-[34px] leading-none tracking-[0.06em] ${className}`}
      style={{ clipPath: clip, padding }}
    >
      {text}
    </motion.span>
  );
}

// kicked: after logging in, the ball rolls down onto the centre spot; the
// start screen then kicks a copy of it into the corner (ballRef points at it).
export default function Wordmark({ intro = false, kicked = false, ballRef }) {
  const animate = (props) => (intro ? props : { initial: false });
  return (
    <div role="img" aria-label={APP_NAME} className="flex items-center">
      <Bar
        text="EXTRA"
        className="bg-white text-teal-800"
        clip="polygon(0 0, 100% 0, 90% 100%, 0 100%)"
        padding="9px 36px 9px 15px"
        motionProps={animate(slideOut("55%", 1.05))}
      />
      {/* The ball sits on top of both bars (z-10), overlapping their inner ends. */}
      <motion.span
        className="relative z-10 -mx-6"
        {...animate({
          initial: { x: BOUNCE.x, y: BOUNCE.y[0], rotate: -600 },
          animate: { x: 0, y: BOUNCE.y, rotate: 0 },
          transition: {
            x: { duration: BOUNCE.duration * 0.9, ease: "easeOut" },
            y: { duration: BOUNCE.duration, times: BOUNCE.times, ease: BOUNCE.ease },
            rotate: { duration: BOUNCE.duration * 0.9, ease: "easeOut" },
          },
        })}
      >
        <motion.span
          className="block"
          animate={kicked ? { y: 64, rotate: 200 } : { y: 0, rotate: 0 }}
          transition={{ duration: 0.38, ease: [0.2, 0.8, 0.3, 1] }}
        >
          <span ref={ballRef} className="block rounded-full">
            <Logo size={112} animated />
          </span>
        </motion.span>
      </motion.span>
      <Bar
        text="TIME"
        className="bg-coral-500 text-white"
        clip="polygon(10% 0, 100% 0, 100% 100%, 0 100%)"
        padding="9px 15px 9px 36px"
        motionProps={animate(slideOut("-55%", 1.15))}
      />
    </div>
  );
}
