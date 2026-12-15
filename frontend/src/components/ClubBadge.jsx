// A round club badge: the club's short code on its main colour, e.g. "ARS" on red.
// (Simple shapes and colours only: real club crests are trademarks.)

// Dark text on light colours (like Dortmund's yellow), white text on dark ones,
// so the code is always readable. Uses the standard "relative luminance" formula.
function textColourFor(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.6 ? "#1D3B3F" : "#FFFFFF";
}

export default function ClubBadge({ team, size = 36 }) {
  const colour = team.colour ?? "#1D4D52";
  return (
    <span
      aria-hidden="true" // the club's name is always written next to it
      className="inline-flex shrink-0 items-center justify-center rounded-full font-bold"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.3,
        background: colour,
        color: textColourFor(colour),
      }}
    >
      {team.short_name ?? team.name.slice(0, 3).toUpperCase()}
    </span>
  );
}
