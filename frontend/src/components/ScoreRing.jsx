// A ring that fills to a share (0 to 1), e.g. 0.75 for 75% correct, with
// whatever is passed as children shown in the middle.
import { motion } from "motion/react";

const SIZE = 184;
const STROKE = 14;
const RADIUS = (SIZE - STROKE) / 2;

export default function ScoreRing({ share, children }) {
  return (
    <div className="relative" style={{ width: SIZE, height: SIZE }}>
      {/* rotate -90deg: the ring starts filling from 12 o'clock, not 3 o'clock. */}
      <svg width={SIZE} height={SIZE} className="-rotate-90" aria-hidden="true">
        <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" strokeWidth={STROKE} className="stroke-sand/60" />
        {/* pathLength: Motion draws this share of the circle's outline, animating from 0. */}
        <motion.circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE}
          strokeLinecap="round"
          className="stroke-coral-500"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: share }}
          transition={{ duration: 1.2, ease: [0.2, 0.8, 0.2, 1], delay: 0.3 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}
