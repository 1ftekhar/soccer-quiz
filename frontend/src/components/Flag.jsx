// A country's flag, drawn from simple stripes (our own drawing, no image files),
// for the league cards. Keyed by the league's code; an unknown code falls back
// to the league's two colours as stripes, so a new league still gets a flag.
// The colours are softened a little (slightly less saturated) to suit the
// app's flat theme, like each league's colours, while still reading as flags.
const STRIPES = {
  // [direction, colours]: "row" = vertical bands, "col" = horizontal bands.
  ESP: ["col", ["#A01F25", "#D1AC20", "#D1AC20", "#A01F25"]], // the yellow band is twice as tall
  GER: ["col", ["#1F2A2A", "#BF1E1E", "#DDB922"]],
  ITA: ["row", ["#168D4F", "#F7F1EA", "#C33641"]],
  FRA: ["row", ["#16548E", "#F7F1EA", "#E1473D"]],
};

export default function Flag({ code, colour = "#1D4D52", trim = "#FFFFFF", className = "" }) {
  // England: a red cross on white.
  if (code === "ENG") {
    return (
      <svg viewBox="0 0 30 20" preserveAspectRatio="none" aria-hidden="true" className={className}>
        <rect width="30" height="20" fill="#F7F1EA" />
        <rect x="12.5" width="5" height="20" fill="#C11E2F" />
        <rect y="7.5" width="30" height="5" fill="#C11E2F" />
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
