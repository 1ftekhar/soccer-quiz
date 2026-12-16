// The bottom tab bar: Play, Table (the leaderboard), Rules and You, on a dark bar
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
  "press relative flex flex-1 flex-col items-center gap-0.5 py-1 font-label text-[9px] tracking-[0.12em] uppercase transition-colors";

// The rules of a timed quiz, shown when you tap the Rules tab.
const RULES = [
  ["clock", "You start with 90 seconds. Answer as many questions as you can."],
  ["play", "A right answer adds a second. A wrong one takes a second away."],
  ["trophy", "Get 3 right in a row and the questions get harder: easy, then medium, then hard."],
  ["info", "Easy is worth 1 point, medium 2 and hard 3. Your best score goes on the leaderboard."],
];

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
  const [rulesOpen, setRulesOpen] = useState(false);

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
        <div className="mx-auto flex max-w-md rounded-t-2xl bg-teal-900 px-3 pt-1.5 pb-2.5 shadow-[0_-4px_24px_rgb(16_44_47/0.25)]">
          {TABS.map((tab) => {
            const active = tab.isActive(pathname);
            return (
              <Link
                key={tab.to}
                to={tab.to}
                aria-current={active ? "page" : undefined}
                className={`${tabClass} ${active ? "text-white" : "text-white/55"}`}
              >
                <Icon name={tab.icon} className="h-5 w-5" />
                <span>{tab.label}</span>
                {active && <ActiveLine />}
              </Link>
            );
          })}

          <button type="button" onClick={() => setRulesOpen(true)} className={`${tabClass} text-white/55`}>
            <Icon name="info" className="h-5 w-5" />
            <span>Rules</span>
          </button>

          {user ? (
            <button type="button" onClick={() => setSheetOpen(true)} className={`${tabClass} text-white/55`}>
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-coral-100 font-sans text-[9px] font-bold tracking-normal text-coral-700">
                {user.username.slice(0, 2).toUpperCase()}
              </span>
              <span>You</span>
            </button>
          ) : (
            <Link to="/login" className={`${tabClass} text-white/55`}>
              <Icon name="user" className="h-5 w-5" />
              <span>Log in</span>
            </Link>
          )}
        </div>
      </nav>

      <BottomSheet open={rulesOpen} onClose={() => setRulesOpen(false)} label="How to play">
        <h2 className="font-score text-[34px] leading-none tracking-wide">How to play</h2>
        <ul className="mt-4 space-y-3.5">
          {RULES.map(([icon, text]) => (
            <li key={icon} className="flex gap-3 text-[15px] leading-snug">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700">
                <Icon name={icon} className="h-4.5 w-4.5" />
              </span>
              <span className="pt-1">{text}</span>
            </li>
          ))}
        </ul>
        <Button onClick={() => setRulesOpen(false)} className="mt-6" autoFocus>
          Got it
        </Button>
      </BottomSheet>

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
