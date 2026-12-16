// A small two-colour tag with a short code, like a kit: "ARS" on red with a
// white trim down the right side. Used for leagues (ENG, ESP…) and clubs.
// (Our own shape and colours: real crests and league logos are trademarks.)

// Dark text on light colours (like Dortmund's yellow), white on dark ones,
// so the code is always readable. The standard "relative luminance" formula.
export function isLight(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.6;
}

// A soft tint of a category's colour, for its card or tile: the main colour,
// or the trim when the main one is too light to show (like England's white).
function hexToRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(" ");
}
export function accentOf(colour = "#1D4D52", trim = "#1D4D52") {
  return isLight(colour) ? trim : colour;
}
export function tintStyle(colour, trim) {
  const rgb = hexToRgb(accentOf(colour, trim));
  return { background: `rgb(${rgb} / 0.1)`, borderColor: `rgb(${rgb} / 0.22)` };
}

// size "sm" is the small tag on Table rows, showing where a score was won.
export default function CodeTag({ code, colour = "#1D4D52", trim = "#FFFFFF", size = "md", className = "" }) {
  const light = isLight(colour);
  const small = size === "sm";
  return (
    <span
      aria-hidden="true" // the full name is always written next to it
      className={`inline-flex shrink-0 items-center justify-center font-score leading-none tracking-wide ${
        small ? "h-5 w-9 rounded-md text-[12px]" : "h-8 w-12 rounded-lg text-[17px]"
      } ${
        light ? "text-ink ring-1 ring-sand ring-inset" : "text-white"
      } ${className}`}
      style={{
        background: colour,
        // The trim: a 7px stripe of the second colour down the right edge.
        // (A white trim on a white tag would vanish, so it's drawn in sand.)
        boxShadow: `inset ${small ? -4 : -7}px 0 0 ${light && isLight(trim) ? "#E8DDD3" : trim}`,
      }}
    >
      <span className={small ? "-ml-1" : "-ml-1.5"}>{code}</span>
    </span>
  );
}
