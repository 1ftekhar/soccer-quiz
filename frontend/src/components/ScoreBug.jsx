// The angled bar from a TV match broadcast ("score bug"): a few segments side
// by side, each slanted and overlapping the one before.
//   <ScoreBug segments={[{ label: "Arsenal" }, { value: "1:07", tone: "coral" }]} />
// A segment has a "label" (small Oswald capitals) or a "value" (big scoreboard
// digits), and a tone: white, coral or dark.

const TONES = {
  white: "bg-white text-teal-700",
  coral: "bg-coral-500 text-white",
  dark: "bg-teal-900 text-white",
};

// The slant. The first segment is straight on its left; the last on its right.
function clipFor(index, count) {
  const left = index === 0 ? "0 0" : "10px 0";
  const bottomLeft = "0 100%";
  const right = index === count - 1 ? "100% 0, 100% 100%" : "100% 0, calc(100% - 10px) 100%";
  return `polygon(${left}, ${right}, ${bottomLeft})`;
}

export default function ScoreBug({ segments, className = "" }) {
  return (
    <div className={`flex h-8 items-stretch ${className}`}>
      {segments.map((segment, index) => (
        <div
          key={index}
          className={`flex items-center ${TONES[segment.tone ?? "white"]} ${
            index === 0 ? "pr-5 pl-3" : "-ml-2 pr-4 pl-5"
          }`}
          style={{ clipPath: clipFor(index, segments.length) }}
        >
          {segment.value !== undefined ? (
            <span className="font-score text-[22px] leading-none tracking-wide tabular-nums">
              {segment.value}
            </span>
          ) : (
            <span className="font-label text-xs font-medium tracking-[0.12em] whitespace-nowrap uppercase">
              {segment.label}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
