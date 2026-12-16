// A small pill for a level reached: signal bars (1 for easy, 2 for medium,
// 3 for hard) and the level's name. Used on the leaderboard.
const STYLES = {
  easy: "bg-teal-100 text-teal-700",
  medium: "bg-coral-100 text-coral-700",
  hard: "bg-teal-700 text-white",
};
const LEVELS = ["easy", "medium", "hard"];

export default function LevelPill({ level, className = "" }) {
  const lit = LEVELS.indexOf(level) + 1;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-label text-[9px] font-semibold tracking-[0.12em] uppercase ${STYLES[level] ?? STYLES.easy} ${className}`}
    >
      <svg width="11" height="9" viewBox="0 0 11 9" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <rect key={i} x={i * 4} y={6 - i * 3} width="3" height={3 + i * 3} rx="0.6" fill="currentColor" opacity={i < lit ? 1 : 0.3} />
        ))}
      </svg>
      <span className="sr-only">Highest level: </span>
      {level}
    </span>
  );
}
