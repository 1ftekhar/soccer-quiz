import { Link, NavLink } from "react-router";

// NavLink knows whether its page is the one being shown (isActive),
// so the current page's link can be highlighted.
function navLinkClass({ isActive }) {
  const base = "rounded-md px-3 py-2 text-sm font-medium transition-colors";
  return isActive
    ? `${base} bg-pitch-900 text-white`
    : `${base} text-pitch-100 hover:bg-pitch-800 hover:text-white`;
}

export default function NavBar() {
  return (
    <header className="bg-pitch-700 shadow">
      <nav className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
        <Link to="/" className="text-lg font-bold text-white">
          ⚽ Soccer Quiz
        </Link>
        <div className="flex gap-1">
          {/* "end": only highlight Play on exactly "/", not on every page. */}
          <NavLink to="/" end className={navLinkClass}>
            Play
          </NavLink>
          <NavLink to="/leaderboard" className={navLinkClass}>
            Leaderboard
          </NavLink>
        </div>
      </nav>
    </header>
  );
}
