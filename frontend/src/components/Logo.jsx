// The Extra Time ball: a big football inside a clock ring. It's the centre of
// the wordmark (Wordmark.jsx) and, on its own, the small logo in the corner
// of every screen.
//
// When `animated`, the coral ring sweeps round like a clock hand, and the
// ball turns slowly and bobs. It's drawn in SVG, so it's sharp at any size.
// The animations are CSS (in index.css), so "Reduce motion" stops them.
import { Icon } from "./ui.jsx";

export const APP_NAME = "Extra Time";
export const TAGLINE = "Earn every second";

const RING = 2 * Math.PI * 38; // the ring's length, for the sweep animation

// ball: { colour, trim } to paint the ball in a club's or league's colours
// (the quiz's corner ball); otherwise the usual cream ball with teal panels.
export default function Logo({ size = 96, animated = false, ball = null }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      role="img"
      aria-label={`${APP_NAME} logo`}
      className={animated ? "logo-animated" : undefined}
    >
      <circle cx="48" cy="48" r="46" className="fill-teal-900" />
      {/* The clock ring: a faint track, the sweeping coral arc, and a gold dot at 12 o'clock. */}
      <circle cx="48" cy="48" r="38" fill="none" stroke="white" strokeOpacity="0.18" strokeWidth="5" />
      <circle
        className="logo-ring stroke-coral-500"
        cx="48"
        cy="48"
        r="38"
        fill="none"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={RING}
        strokeDashoffset={animated ? RING : 0}
        transform="rotate(-90 48 48)"
      />
      <circle cx="48" cy="10" r="3" fill="#E9B872" />

      {/* The ball: a pentagon in the middle and the seams around it, drawn
          around (0, 0) and then moved to the centre and enlarged. (The spin
          animation goes on the outer group, so it doesn't replace this move.) */}
      <g className="logo-ball">
        <g transform="translate(48 48) scale(1.38)">
          <circle r="20" fill={ball?.colour ?? "#F3E9E1"} />
          <path
            d="M0 -9 l8.6 6.2 -3.3 10.1 h-10.6 l-3.3 -10.1 z"
            className={ball ? undefined : "fill-teal-700"}
            fill={ball?.trim}
          />
          <path
            d="M0 -9 v-9 M8.6 -2.8 l8.4 -2.8 M5.3 7.3 l5.2 7.2 M-5.3 7.3 l-5.2 7.2 M-8.6 -2.8 l-8.4 -2.8"
            className={ball ? undefined : "stroke-teal-700"}
            stroke={ball?.trim}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>
      </g>
    </svg>
  );
}

// The same clock ring, with a round coloured badge and an icon in the middle
// instead of the ball. The pickers use it to echo the card you tapped on the
// Play home page (a flag for League quiz, a shirt for Team quiz).
// badgeRef: lets a flight land on the badge (see Flight.jsx).
export function RingBadge({ icon, badgeClass, size = 50, badgeRef }) {
  return (
    <span className="logo-animated relative block" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 96 96" aria-hidden="true" className="absolute inset-0">
        <circle cx="48" cy="48" r="46" className="fill-teal-900" />
        <circle cx="48" cy="48" r="38" fill="none" stroke="white" strokeOpacity="0.18" strokeWidth="5" />
        <circle
          className="logo-ring stroke-coral-500"
          cx="48"
          cy="48"
          r="38"
          fill="none"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={RING}
          strokeDashoffset={RING}
          transform="rotate(-90 48 48)"
        />
        <circle cx="48" cy="10" r="3" fill="#E9B872" />
      </svg>
      {/* inset 17%: the badge fills the space just inside the ring. */}
      <span ref={badgeRef} className={`absolute inset-[17%] flex items-center justify-center rounded-full ${badgeClass}`}>
        <Icon name={icon} className="h-[55%] w-[55%]" />
      </span>
    </span>
  );
}
