// A countdown that follows the server's clock.
//
// The server says "time_left_ms: 61500" in each reply. We turn that into a
// moment on *this* device's clock ("ends at Date.now() + 61500") and count
// down to it. We never use the server's deadline directly: a phone whose
// clock is a few minutes off would then show the wrong time.
//
// The server still decides when time is up. This is only the display.
import { useEffect, useState } from "react";

const TICK_MS = 200; // redraw 5 times a second, so the display never lags a full second

export function endsAtFrom(timeLeftMs) {
  return Date.now() + timeLeftMs;
}

// Returns the milliseconds left, or null while `endsAt` isn't known yet
// (before the quiz has loaded).
export default function useCountdown(endsAt) {
  const [msLeft, setMsLeft] = useState(null);

  useEffect(() => {
    if (endsAt === null) return;
    function tick() {
      setMsLeft(Math.max(0, endsAt - Date.now()));
    }
    tick(); // update straight away when endsAt changes (+1s / -1s)
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer); // stop ticking when the page closes
  }, [endsAt]);

  return msLeft;
}

// 61500 -> "1:02" (rounded up, so the clock shows 0:00 only when time is really up)
export function formatClock(ms) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
