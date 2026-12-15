// The bottom tab bar: Play, Leaderboard and You. It's where a thumb reaches
// on a phone. It's hidden on the log-in screens and during a quiz, so nothing
// distracts from the clock.
import { motion } from "motion/react";
import { startTransition, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import { useAuth } from "../AuthContext.jsx";
import { BottomSheet, Button, Icon } from "./ui.jsx";

const HIDDEN_ON = [/^\/login$/, /^\/register$/, /^\/quiz\/\d+$/]; // a quiz, but not its results

const TABS = [
  { to: "/play", label: "Play", icon: "play", isActive: (path) => path === "/play" || path.startsWith("/quiz") },
  { to: "/leaderboard", label: "Leaderboard", icon: "trophy", isActive: (path) => path === "/leaderboard" },
];

const tabClass = "press relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium";

// The highlight behind the current tab slides between tabs (see layoutId in ui.jsx).
function ActiveHighlight() {
  return (
    <motion.span
      layoutId="tab-highlight"
      className="absolute inset-x-3 inset-y-0.5 rounded-2xl bg-teal-50"
      transition={{ type: "spring", stiffness: 500, damping: 35 }}
    />
  );
}

export default function TabBar() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [sheetOpen, setSheetOpen] = useState(false);

  if (HIDDEN_ON.some((pattern) => pattern.test(pathname))) {
    return null;
  }

  function handleLogout() {
    setSheetOpen(false);
    // Navigating and logging out in one transition, so React applies them
    // together (otherwise a protected page would flash a redirect first).
    startTransition(() => {
      navigate("/login");
      logout();
    });
  }

  return (
    <>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40">
        <div className="mx-auto flex max-w-md rounded-t-3xl bg-white px-3 pt-2 pb-3 shadow-[0_-4px_24px_rgb(29_77_82/0.08)]">
          {TABS.map((tab) => {
            const active = tab.isActive(pathname);
            return (
              <Link
                key={tab.to}
                to={tab.to}
                aria-current={active ? "page" : undefined}
                className={`${tabClass} ${active ? "text-teal-700" : "text-muted"}`}
              >
                {active && <ActiveHighlight />}
                <Icon name={tab.icon} className="relative h-6 w-6" />
                <span className="relative">{tab.label}</span>
              </Link>
            );
          })}

          {user ? (
            <button type="button" onClick={() => setSheetOpen(true)} className={`${tabClass} text-muted`}>
              <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-coral-100 text-[10px] font-bold text-coral-700">
                {user.username.slice(0, 2).toUpperCase()}
              </span>
              <span className="relative">You</span>
            </button>
          ) : (
            <Link to="/login" className={`${tabClass} text-muted`}>
              <Icon name="user" className="relative h-6 w-6" />
              <span className="relative">Log in</span>
            </Link>
          )}
        </div>
      </nav>

      <BottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)} label="Your account">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-coral-100 text-lg font-bold text-coral-700">
            {user?.username.slice(0, 2).toUpperCase()}
          </span>
          <div>
            <p className="font-score text-[30px] leading-none tracking-wide">{user?.username}</p>
            <p className="text-sm text-muted">Signed in</p>
          </div>
        </div>
        <Button variant="outline" onClick={handleLogout} className="mt-6 flex items-center justify-center gap-2" autoFocus>
          <Icon name="logout" />
          Log out
        </Button>
      </BottomSheet>
    </>
  );
}
