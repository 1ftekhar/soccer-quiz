import { startTransition } from "react";
import { Link, NavLink, useNavigate } from "react-router";

import { useAuth } from "../AuthContext.jsx";

// NavLink knows whether its page is the one being shown (isActive),
// so the current page's link can be highlighted.
function navLinkClass({ isActive }) {
  const base = "whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors";
  return isActive
    ? `${base} bg-pitch-900 text-white`
    : `${base} text-pitch-100 hover:bg-pitch-800 hover:text-white`;
}

export default function NavBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    // React Router runs navigations as low-priority "transitions", while
    // logout() is urgent, so React would show the logged-out state on the
    // current page first, and a protected page would redirect to /login.
    // Doing both inside one transition makes React apply them together.
    startTransition(() => {
      navigate("/");
      logout();
    });
  }

  return (
    <header className="bg-pitch-700 shadow">
      {/* flex-wrap: on narrow screens the links move to a second row instead of overflowing. */}
      <nav className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link to="/" className="whitespace-nowrap text-lg font-bold text-white">
          ⚽ Soccer Quiz
        </Link>
        <div className="flex flex-wrap items-center gap-1">
          <NavLink to="/play" className={navLinkClass}>
            Play
          </NavLink>
          <NavLink to="/leaderboard" className={navLinkClass}>
            Leaderboard
          </NavLink>

          {user ? (
            <>
              {/* "hidden sm:inline": hidden on phones, shown from small-tablet width up. */}
              <span className="ml-2 hidden text-sm text-pitch-100 sm:inline">👤 {user.username}</span>
              <button
                type="button"
                onClick={handleLogout}
                className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-pitch-100 hover:bg-pitch-800 hover:text-white"
              >
                Log out
              </button>
            </>
          ) : (
            <NavLink to="/login" className={navLinkClass}>
              Log in
            </NavLink>
          )}
        </div>
      </nav>
    </header>
  );
}
