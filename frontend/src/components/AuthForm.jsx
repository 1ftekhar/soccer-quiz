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
      <PitchHeader markings="centre" className="pt-12 pb-9">
        <div className="flex flex-col items-center text-center">
          <motion.div
            variants={{ hidden: { opacity: 0, y: -40 }, shown: { opacity: 1, y: 0 } }}
            transition={{ type: "spring", stiffness: 300, damping: 11 }}
          >
            <Logo size={92} animated />
          </motion.div>
          <motion.p variants={rise} className="mt-4 font-score text-[52px] leading-none tracking-wide">
            {APP_NAME}
          </motion.p>
          <motion.p variants={rise} className="mt-1 font-label text-xs tracking-[0.3em] text-coral-400 uppercase">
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
