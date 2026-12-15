// The Extra Time logo: a football inside a clock ring.
//
// When `animated`, the coral ring sweeps round like a clock hand, and the
// ball turns slowly and bobs. It's drawn in SVG, so it's sharp at any size.
// The animations are CSS (in index.css), so "Reduce motion" stops them.
export const APP_NAME = "Extra Time";
export const TAGLINE = "Earn every second.";

const RING = 2 * Math.PI * 38; // the ring's length, for the sweep animation

export default function Logo({ size = 96, animated = false }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      role="img"
      aria-label={`${APP_NAME} logo`}
      className={animated ? "logo-animated" : undefined}
    >
      <circle cx="48" cy="48" r="46" className="fill-teal-700" />
      {/* The clock ring: a faint track, the sweeping coral arc, and a gold dot at 12 o'clock. */}
      <circle cx="48" cy="48" r="38" fill="none" stroke="white" strokeOpacity="0.12" strokeWidth="4" />
      <circle
        className="logo-ring stroke-coral-500"
        cx="48"
        cy="48"
        r="38"
        fill="none"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={RING}
        strokeDashoffset={animated ? RING : 0}
        transform="rotate(-90 48 48)"
      />
      <circle cx="48" cy="10" r="3" fill="#E9B872" />

      {/* The ball: a pentagon in the middle and the seams around it. */}
      <g className="logo-ball">
        <circle cx="48" cy="48" r="20" fill="#F3E9E1" />
        <path d="M48 39 l8.6 6.2 -3.3 10.1 h-10.6 l-3.3 -10.1 z" className="fill-teal-700" />
        <path
          d="M48 39 v-9 M56.6 45.2 l8.4 -2.8 M53.3 55.3 l5.2 7.2 M42.7 55.3 l-5.2 7.2 M39.4 45.2 l-8.4 -2.8"
          className="stroke-teal-700"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
