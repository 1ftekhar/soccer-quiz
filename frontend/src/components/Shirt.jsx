// A football shirt with a number on the back, drawn in SVG: our own simple
// shape, used for the leaderboard's top three.
export default function Shirt({ number, colour, trim, size = 56 }) {
  return (
    <svg width={size} height={size * 0.9} viewBox="0 0 44 40" aria-hidden="true">
      <path
        d="M14 2 L6 6 L1 15 L8 19 L10 16 L10 38 L34 38 L34 16 L36 19 L43 15 L38 6 L30 2 Q22 8 14 2 Z"
        fill={colour}
        stroke="rgb(0 0 0 / 0.18)"
        strokeWidth="0.8"
      />
      {/* The collar, and the number in scoreboard digits. */}
      <path d="M14 2 Q22 8 30 2" fill="none" stroke={trim} strokeWidth="2" />
      <text x="22" y="32" textAnchor="middle" fontFamily="Oswald Variable, sans-serif" fontWeight="600" fontSize="17" fill={trim}>
        {number}
      </text>
    </svg>
  );
}
