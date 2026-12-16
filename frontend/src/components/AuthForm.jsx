// The log-in and sign-up screen: a pitch with the animated logo bouncing on
// it and the app's name in scoreboard type, then a username and password
// form and a link to switch between the two.
// This is the only screen that shows the app's name.
import { motion } from "motion/react";
import { useState } from "react";

import Logo, { APP_NAME, TAGLINE } from "./Logo.jsx";
import PitchHeader from "./PitchHeader.jsx";
import { Button, TextField } from "./ui.jsx";

// Motion "variants": named animation states. The parent tells its children
// to animate one after another (staggerChildren), so the screen builds up
// from top to bottom instead of appearing all at once.
const screen = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.06 } },
};
const rise = {
  hidden: { opacity: 0, y: 14 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.2, 0.8, 0.2, 1] } },
};

// The logo's entrance, as keyframes: it comes in from off the left edge of
// the screen, bouncing as it rolls to the middle.
// x: how far left of centre it is (it slows down as it arrives: easeOut).
// y: how high it is (0 = on the pitch). times: when each y keyframe is
// reached (0 = start, 1 = end); ease: falling speeds up (easeIn), rising
// slows down (easeOut), like a real bounce.
const DROP = {
  duration: 1.4,
  x: -320,
  y: [-110, 0, -64, 0, -22, 0, -6, 0],
  times: [0, 0.42, 0.58, 0.72, 0.82, 0.9, 0.95, 1],
  ease: ["easeIn", "easeOut", "easeIn", "easeOut", "easeIn", "easeOut", "easeIn"],
  // The shadow: wide and dark when the ball is down, smaller while it's up.
  shadow: [0.45, 1, 0.55, 1, 0.8, 1, 0.95, 1],
};

// The name and tagline wait until the ball has landed.
const riseAfterDrop = {
  hidden: { opacity: 0, y: 14 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.2, 0.8, 0.2, 1], delay: 0.55 } },
};

export default function AuthForm({ title, subtitle, submitLabel, onSubmit, footer, validate = false }) {
  // "Controlled inputs": React state holds what's typed, and the inputs show it.
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [attempts, setAttempts] = useState(0); // counts failed tries, to replay the shake
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault(); // stop the browser from reloading the page
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(username, password);
    } catch (err) {
      setError(err.message); // e.g. "Incorrect username or password"
      setAttempts((n) => n + 1);
      setSubmitting(false);
    }
    // On success the page navigates away, so there's nothing to reset.
  }

  // On the sign-up page, the browser checks the same rules as the API
  // before sending. The API still checks too: never trust the browser alone.
  const usernameRules = validate ? { minLength: 3, maxLength: 30, pattern: "[A-Za-z0-9_]+" } : {};
  const passwordRules = validate ? { minLength: 8, maxLength: 128 } : {};

  return (
    <motion.section variants={screen} initial="hidden" animate="shown">
      <PitchHeader markings="centre" logo={false} className="pt-12 pb-9">
        <div className="flex flex-col items-center text-center">
          {/* The logo comes in from the left like a ball: it bounces three times
              (each lower) and spins forwards as it rolls to the middle. Its
              shadow on the pitch follows it, growing as the ball comes down. */}
          <div className="relative">
            <motion.div
              initial={{ x: DROP.x, y: DROP.y[0], rotate: -540 }}
              animate={{ x: 0, y: DROP.y, rotate: 0 }}
              transition={{
                x: { duration: DROP.duration * 0.9, ease: "easeOut" },
                y: { duration: DROP.duration, times: DROP.times, ease: DROP.ease },
                rotate: { duration: DROP.duration * 0.9, ease: "easeOut" },
              }}
              className="relative z-10"
            >
              <Logo size={92} animated />
            </motion.div>
            <motion.span
              aria-hidden="true"
              initial={{ x: DROP.x, scaleX: DROP.shadow[0], opacity: 0 }}
              animate={{ x: 0, scaleX: DROP.shadow, opacity: DROP.shadow.map((x) => x * 0.35) }}
              transition={{
                x: { duration: DROP.duration * 0.9, ease: "easeOut" },
                default: { duration: DROP.duration, times: DROP.times, ease: DROP.ease },
              }}
              className="absolute -bottom-2 left-1/2 -ml-9 h-3 w-18 rounded-[50%] bg-black blur-[3px]"
            />
          </div>
          <motion.p variants={riseAfterDrop} className="mt-4 font-score text-[52px] leading-none tracking-wide">
            {APP_NAME}
          </motion.p>
          <motion.p variants={riseAfterDrop} className="mt-1 font-label text-xs tracking-[0.3em] text-coral-400 uppercase">
            {TAGLINE}
          </motion.p>
        </div>
      </PitchHeader>

      <div className="mx-auto max-w-sm">
      <motion.h1 variants={rise} className="mt-7 font-serif text-[28px] leading-tight font-semibold">
        {title}
      </motion.h1>
      <motion.p variants={rise} className="mt-1 text-sm text-muted">
        {subtitle}
      </motion.p>

      <motion.form variants={rise} onSubmit={handleSubmit} className="mt-6 w-full space-y-3 text-left">
        <TextField
          icon="user"
          label="Username"
          hint={validate ? "3–30 letters, numbers or _" : undefined}
          required
          autoComplete="username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          title={validate ? "3–30 letters, numbers or underscores" : undefined}
          {...usernameRules}
        />
        <TextField
          icon="lock"
          label="Password"
          type="password"
          hint={validate ? "At least 8 characters" : undefined}
          required
          autoComplete={validate ? "new-password" : "current-password"}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          {...passwordRules}
        />

        {/* role="alert": screen readers read the message out as soon as it appears. */}
        <p role="alert" className="min-h-5 px-4 text-sm text-wrong">
          {error}
        </p>

        {/* A new key on each failed try makes React replace the element,
            which replays its shake animation. */}
        <div key={attempts} className={attempts > 0 ? "animate-shake" : undefined}>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Please wait…" : submitLabel}
          </Button>
        </div>
      </motion.form>

      <motion.p variants={rise} className="mt-4 text-center font-label text-sm tracking-wide text-teal-700 uppercase">
        {footer}
      </motion.p>
      </div>
    </motion.section>
  );
}
