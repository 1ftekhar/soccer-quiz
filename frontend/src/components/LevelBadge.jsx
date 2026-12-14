// A coloured pill showing a difficulty level: easy (green), medium (amber), hard (red).
const STYLES = {
  easy: "bg-green-100 text-green-800",
  medium: "bg-amber-100 text-amber-800",
  hard: "bg-red-100 text-red-800",
};

export default function LevelBadge({ level }) {
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${STYLES[level]}`}>
      {level}
    </span>
  );
}
