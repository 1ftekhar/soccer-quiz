// The entry point: finds <div id="root"> in index.html and renders the app into it.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import { BrowserRouter } from "react-router";

import App from "./App.jsx";
import { AuthProvider } from "./AuthContext.jsx";
import { FlightProvider } from "./components/Flight.jsx";
import "./index.css";
import { api } from "./api.js";
import { unlockAudio } from "./sound.js";

// Wake the server as soon as the page opens, so it's ready by the time the
// player taps something. If it's asleep, the "Warming up" screen shows.
api("/health").catch(() => {});

// Phones only allow sound after a tap, so the first taps "unlock" it.
// (Both events: iPhones count a finished touch, other devices a pointer press.)
for (const event of ["touchend", "pointerdown"]) {
  document.addEventListener(event, unlockAudio, { passive: true });
}

createRoot(document.getElementById("root")).render(
  // StrictMode: extra checks during development only (it runs effects twice
  // on purpose, to reveal bugs in cleanup code). It does nothing in production.
  <StrictMode>
    {/* BrowserRouter: lets us show different pages for different URLs. */}
    <BrowserRouter>
      {/* AuthProvider: makes the logged-in user available to every page. */}
      <AuthProvider>
        {/* reducedMotion="user": if the device asks for less motion, Motion
            skips movement animations (fades still run, but nothing slides). */}
        <MotionConfig reducedMotion="user">
          {/* FlightProvider: lets an element fly from one page to its place on the next. */}
          <FlightProvider>
            <App />
          </FlightProvider>
        </MotionConfig>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
