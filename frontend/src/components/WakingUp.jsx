// "Warming up the stadium": covers the screen while the server is slow to
// answer, which on the free hosting plan means it's waking up from a nap.
// It appears only after a request has taken more than 3 seconds (see api.js),
// so on a normal visit it never shows.
import { AnimatePresence, motion } from "motion/react";
import { useSyncExternalStore } from "react";

import { isServerSlow, subscribeToSlowRequests } from "../api.js";

export default function WakingUp() {
  const slow = useSyncExternalStore(subscribeToSlowRequests, isServerSlow);
  return (
    <AnimatePresence>
      {slow && (
        <motion.div
          role="status"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden bg-teal-700 px-8 text-center text-white"
          style={{
            backgroundImage:
              "repeating-linear-gradient(90deg, var(--color-pitch-stripe) 0 48px, transparent 48px 96px)",
          }}
        >
          {/* The pitch lines: centre circle and halfway line, penalty boxes at the ends. */}
          <svg
            aria-hidden="true"
            viewBox="0 0 400 800"
            preserveAspectRatio="xMidYMid slice"
            className="pointer-events-none absolute inset-0 h-full w-full"
            fill="none"
            stroke="white"
            strokeOpacity="0.22"
            strokeWidth="2"
          >
            <line x1="0" y1="400" x2="400" y2="400" />
            <circle cx="200" cy="400" r="80" />
            <rect x="100" y="-2" width="200" height="90" />
            <rect x="100" y="712" width="200" height="90" />
          </svg>

          <p className="relative font-score text-[44px] leading-[1.05] tracking-wide uppercase">
            Warming up
            <br />
            the stadium<span className="waking-dots" />
          </p>

          {/* A ball rolling along the touchline, over and over. */}
          <div aria-hidden="true" className="relative mt-7 h-10 w-56 border-b-2 border-white/30">
            <svg width="30" height="30" viewBox="0 0 40 40" className="waking-ball absolute bottom-0.5 left-0">
              <circle cx="20" cy="20" r="18" fill="#F3E9E1" />
              <path d="M20 12 l7.6 5.5 -2.9 8.9 h-9.4 l-2.9 -8.9 z" className="fill-teal-700" />
            </svg>
          </div>

          <p className="relative mt-6 max-w-72 text-sm leading-relaxed text-white/80">
            The free server naps when nobody's playing. Waking it takes up to a minute, just this once.
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
