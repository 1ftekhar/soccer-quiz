// A small two-colour tag with a short code, like a kit: "ARS" on red with a
// white trim down the right side. Used for leagues (ENG, ESP…) and clubs.
// (Our own shape and colours: real crests and league logos are trademarks.)

// Dark text on light colours (like Dortmund's yellow), white on dark ones,
// so the code is always readable. The standard "relative luminance" formula.
export function isLight(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.6;
}

export default function CodeTag({ code, colour = "#1D4D52", trim = "#FFFFFF", className = "" }) {
  const light = isLight(colour);
  return (
    <span
      aria-hidden="true" // the full name is always written next to it
      className={`inline-flex h-8 w-12 shrink-0 items-center justify-center rounded-lg font-score text-[17px] leading-none tracking-wide ${
        light ? "text-ink ring-1 ring-sand ring-inset" : "text-white"
      } ${className}`}
      style={{
        background: colour,
        // The trim: a 7px stripe of the second colour down the right edge.
        // (A white trim on a white tag would vanish, so it's drawn in sand.)
        boxShadow: `inset -7px 0 0 ${light && isLight(trim) ? "#E8DDD3" : trim}`,
      }}
    >
      <span className="-ml-1.5">{code}</span>
    </span>
  );
}
