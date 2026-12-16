// A country's flag, drawn from simple stripes (our own drawing, no image files),
// for the league cards. Keyed by the league's code; an unknown code falls back
// to the league's two colours as stripes, so a new league still gets a flag.
const STRIPES = {
  // [direction, colours]: "row" = vertical bands, "col" = horizontal bands.
  ESP: ["col", ["#AA151B", "#F1BF00", "#F1BF00", "#AA151B"]], // the yellow band is twice as tall
  GER: ["col", ["#000000", "#DD0000", "#FFCE00"]],
  ITA: ["row", ["#009246", "#FFFFFF", "#CE2B37"]],
  FRA: ["row", ["#0055A4", "#FFFFFF", "#EF4135"]],
};

export default function Flag({ code, colour = "#1D4D52", trim = "#FFFFFF", className = "" }) {
  // England: a red cross on white.
  if (code === "ENG") {
    return (
      <svg viewBox="0 0 30 20" preserveAspectRatio="none" aria-hidden="true" className={className}>
        <rect width="30" height="20" fill="#FFFFFF" />
        <rect x="12.5" width="5" height="20" fill="#CE1124" />
        <rect y="7.5" width="30" height="5" fill="#CE1124" />
      </svg>
    );
  }
  const [direction, colours] = STRIPES[code] ?? ["row", [colour, trim]];
  return (
    <span aria-hidden="true" className={`flex ${direction === "col" ? "flex-col" : "flex-row"} ${className}`}>
      {colours.map((band, index) => (
        <span key={index} className="flex-1" style={{ background: band }} />
      ))}
    </span>
  );
}
