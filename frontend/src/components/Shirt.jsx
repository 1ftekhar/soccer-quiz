// A football shirt with a number on the back, drawn in SVG: our own simple
// shape, used for the leaderboard's top three.
//
// The collar is in the second colour (the trim). The number uses it too, but
// only if it stands out clearly on the shirt; otherwise (like Barcelona's blue
// on maroon) it's white or dark, whichever is easier to read.
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
// The standard (WCAG) contrast ratio: 1 = same colour, 21 = black on white.
function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
export function numberColour(colour, trim) {
  if (contrast(colour, trim) >= 3) return trim;
  return contrast(colour, "#FFFFFF") >= contrast(colour, "#1D3B3F") ? "#FFFFFF" : "#1D3B3F";
}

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
      <text x="22" y="32" textAnchor="middle" fontFamily="Oswald Variable, sans-serif" fontWeight="600" fontSize="17" fill={numberColour(colour, trim)}>
        {number}
      </text>
    </svg>
  );
}
