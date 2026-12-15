// A pill showing a difficulty level: easy (teal), medium (coral), hard (dark).
const STYLES = {
  easy: "bg-teal-50 text-teal-700",
  medium: "bg-coral-100 text-coral-700",
  hard: "bg-ink text-white",
};

export default function LevelBadge({ level }) {
  return (
    <span className={`rounded-full px-2.5 py-1 font-sans text-[11px] font-semibold tracking-wider uppercase ${STYLES[level]}`}>
      {level}
    </span>
  );
}
