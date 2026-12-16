// The bottom tab bar: Play, Table (the leaderboard) and You, on a dark bar
// like the stats scoreboard. It's where a thumb reaches on a phone. It's hidden on the log-in screens and during a quiz, so nothing
// distracts from the clock.
import { motion } from "motion/react";
import { startTransition, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import { useAuth } from "../AuthContext.jsx";
import { BottomSheet, Button, Icon } from "./ui.jsx";

const HIDDEN_ON = [/^\/login$/, /^\/register$/, /^\/quiz\/\d+$/]; // a quiz, but not its results

const TABS = [
  { to: "/play", label: "Play", icon: "ball", isActive: (path) => path.startsWith("/play") || path.startsWith("/quiz") },
  { to: "/leaderboard", label: "Table", icon: "podium", isActive: (path) => path === "/leaderboard" },
];

const tabClass =
  "press relative flex flex-1 flex-col items-center gap-1 py-1.5 font-label text-[10px] tracking-[0.12em] uppercase transition-colors";

// A coral line under the current tab. layoutId: Motion slides the same line
// from the old tab to the new one, instead of making a new line.
function ActiveLine() {
  return (
    <motion.span
      layoutId="tab-line"
      className="absolute -bottom-0.5 h-[3px] w-7 rounded-full bg-coral-500"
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
        <div className="mx-auto flex max-w-md rounded-t-3xl bg-teal-900 px-3 pt-2.5 pb-3.5 shadow-[0_-4px_24px_rgb(16_44_47/0.25)]">
          {TABS.map((tab) => {
            const active = tab.isActive(pathname);
            return (
              <Link
                key={tab.to}
                to={tab.to}
                aria-current={active ? "page" : undefined}
                className={`${tabClass} ${active ? "text-white" : "text-white/55"}`}
              >
                <Icon name={tab.icon} className="h-6 w-6" />
                <span>{tab.label}</span>
                {active && <ActiveLine />}
              </Link>
            );
          })}

          {user ? (
            <button type="button" onClick={() => setSheetOpen(true)} className={`${tabClass} text-white/55`}>
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-coral-100 font-sans text-[10px] font-bold tracking-normal text-coral-700">
                {user.username.slice(0, 2).toUpperCase()}
              </span>
              <span>You</span>
            </button>
          ) : (
            <Link to="/login" className={`${tabClass} text-white/55`}>
              <Icon name="user" className="h-6 w-6" />
              <span>Log in</span>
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
