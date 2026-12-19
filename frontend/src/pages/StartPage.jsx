// The start screen, for anyone who isn't logged in (/login and /register).
//
// At first it's a full-screen pitch with the Extra Time wordmark and three
// buttons: Log in, Sign up and Play as guest. Tapping Log in or Sign up
// shrinks the pitch to the top of the screen and slides the form up from the
// bottom. The ✕ (or Escape) closes the form and brings the buttons back.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";

import { useAuth } from "../AuthContext.jsx";
import AuthForm from "../components/AuthForm.jsx";
import { HOME_BAND, useCancelFlight, useLaunch, useReveal } from "../components/Flight.jsx";
import { TAGLINE } from "../components/Logo.jsx";
import { Button, Icon } from "../components/ui.jsx";
import Wordmark from "../components/Wordmark.jsx";

// How tall the pitch is while the form is open, and where the form starts
// (it tucks 24px under the pitch, behind its rounded top corners).
const PITCH_WHEN_OPEN = 250;
const SHEET_TOP = PITCH_WHEN_OPEN - 24;

// The two versions of the form.
const FORMS = {
  login: {
    title: "Welcome back!",
    subtitle: "Ready to test your football knowledge?",
    submitLabel: "Kick off",
    switchLabel: "New here? Create account",
    switchTo: "signup",
  },
  signup: {
    title: "Join the squad",
    subtitle: "Pick a name for the leaderboard.",
    submitLabel: "Create account",
    switchLabel: "Already playing? Log in",
    switchTo: "login",
  },
};

// The three buttons rise in one after another, once the wordmark has built.
const buttons = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.12, delayChildren: 1.3 } },
  gone: { opacity: 0, y: 40, transition: { duration: 0.25 } },
};
const buttonRise = {
  hidden: { opacity: 0, y: 24 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.2, 0.8, 0.2, 1] } },
};

// openForm: "login", "signup" or null (just the buttons). /register opens
// straight onto the sign-up form.
export default function StartPage({ openForm = null }) {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Where the user was trying to go before being sent here (see ProtectedRoute).
  const destination = location.state?.from?.pathname ?? "/play";

  const [form, setFormState] = useState(openForm);
  // The slow entrance (ball bounces in, then the buttons) plays only when the
  // screen first opens with the buttons; after the form has been opened once,
  // the buttons just slide back.
  const [intro] = useState(openForm === null);
  const [kickingOff, setKickingOff] = useState(false); // logging in, then leaving
  const [leaving, setLeaving] = useState(false); // logged in: the sheet drops, the ball is kicked
  const [hasOpened, setHasOpened] = useState(openForm !== null);
  const ballRef = useRef(null); // the wordmark's ball, kicked off after logging in
  const cornerRef = useRef(null); // the top-right corner it's kicked into
  const launch = useLaunch();
  const reveal = useReveal();
  const cancelFlight = useCancelFlight();
  const entrance = intro && !hasOpened;

  function setForm(next) {
    if (next) setHasOpened(true);
    setFormState(next);
  }

  // Escape closes the form, like the ✕.
  useEffect(() => {
    if (!form) return;
    function onKey(event) {
      if (event.key === "Escape") setForm(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey); // cleanup on close
  }, [form]);

  // Already logged in (and not in the middle of kicking off): go straight on.
  if (user && !kickingOff) {
    return <Navigate to={destination} replace />;
  }

  // After logging in, the form drops away and the ball is kicked off the
  // screen; then Play home opens.
  async function handleSubmit(username, password) {
    setKickingOff(true);
    try {
      await (form === "signup" ? register : login)(username, password);
    } catch (err) {
      setKickingOff(false);
      throw err; // the form shows the error
    }
    setLeaving(true);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      navigate(destination, { replace: true });
      return;
    }
    // The kick-off: the form drops and the ball rolls onto the centre spot...
    await new Promise((resolve) => window.setTimeout(resolve, 400));
    // ...is kicked into the top-right corner (where Play home's corner is)...
    await new Promise((resolve) =>
      launch("welcome-ball", ballRef.current, { via: cornerRef.current, kick: true, fit: true, onArrive: resolve }),
    );
    // ...and the ball reveal opens Play home from there.
    await reveal(cornerRef.current, { band: HOME_BAND });
    navigate(destination, { replace: true });
    window.setTimeout(() => cancelFlight("welcome-ball"), 120); // the ball fades with the cover
  }

  const open = form !== null;
  const copy = FORMS[form ?? "login"];

  return (
    // The screen covers the whole page area, centred and no wider than the app.
    <div className="fixed inset-y-0 left-1/2 z-40 w-full max-w-xl -translate-x-1/2 overflow-hidden bg-cream">
      {/* An empty spot in the same place as Play home's corner: the ball is kicked here. */}
      <div ref={cornerRef} aria-hidden="true" className="absolute top-2.5 right-3.5 z-10 h-[50px] w-[50px] rounded-full" />
      {/* The pitch. Its height animates with a CSS transition (full screen <->
          250px), and everything inside stays centred as it shrinks. */}
      <section
        className="absolute inset-x-0 top-0 flex flex-col overflow-hidden bg-teal-700 text-white transition-[height] duration-[600ms] ease-[cubic-bezier(0.2,0.8,0.2,1)]"
        style={{
          height: open ? PITCH_WHEN_OPEN : "100%",
          backgroundImage:
            "repeating-linear-gradient(90deg, var(--color-pitch-stripe) 0 48px, transparent 48px 96px)",
        }}
      >
        {/* Pitch lines: halfway line and centre circle, penalty boxes at the ends. */}
        <svg
          aria-hidden="true"
          viewBox="0 0 400 800"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full"
          fill="none"
          stroke="white"
          strokeOpacity="0.22"
          strokeWidth="2"
        >
          <line x1="0" y1="400" x2="400" y2="400" />
          <circle cx="200" cy="400" r="80" />
          <rect x="100" y="-2" width="200" height="90" />
          <rect x="100" y="712" width="200" height="90" />
        </svg>

        {/* The wordmark and tagline, shrinking to fit the small pitch. */}
        <div className="relative flex flex-1 items-center justify-center">
          <motion.div
            animate={{ scale: open ? 0.7 : 1 }}
            transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
            className="flex flex-col items-center"
          >
            <h1 className="sr-only">Extra Time</h1>
            <Wordmark intro={intro} kicked={leaving} ballRef={ballRef} />
            <motion.p
              initial={intro ? { opacity: 0, y: 10 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: intro ? 1.25 : 0, duration: 0.45 }}
              className="mt-4 font-label text-xs tracking-[0.32em] text-coral-400 uppercase"
            >
              {TAGLINE}
            </motion.p>
          </motion.div>
        </div>

        {/* The three choices, hidden while the form is open. */}
        <AnimatePresence>
          {!open && (
            <motion.div
              key="choices"
              variants={buttons}
              initial={entrance ? "hidden" : { opacity: 0, y: 40 }}
              animate={entrance ? "shown" : { opacity: 1, y: 0 }}
              exit="gone"
              className="relative space-y-3 px-6 pb-[max(2.5rem,env(safe-area-inset-bottom))]"
            >
              <motion.div variants={buttonRise}>
                <Button variant="accent" onClick={() => setForm("login")}>
                  Log in
                </Button>
              </motion.div>
              <motion.div variants={buttonRise}>
                <Button variant="light" onClick={() => setForm("signup")}>
                  Sign up
                </Button>
              </motion.div>
              <motion.div variants={buttonRise}>
                {/* Guest play needs its own server work; it's switched on in the next step. */}
                <Button variant="card" disabled aria-describedby="guest-soon" className="flex items-center justify-center gap-2">
                  <span className="animate-wiggle inline-flex">
                    <Icon name="whistle" className="h-5 w-5" />
                  </span>
                  Play as guest
                  <span id="guest-soon" className="rounded-full bg-teal-900/15 px-2 py-0.5 text-[10px] tracking-[0.12em]">
                    Soon
                  </span>
                </Button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* The form: slides up from the bottom with a little overshoot. */}
      <AnimatePresence>
        {open && !leaving && (
          <motion.section
            key="sheet"
            aria-label={copy.title}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%", transition: { duration: 0.22, ease: "easeIn" } }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
            className="absolute inset-x-0 bottom-0 overflow-y-auto rounded-t-[28px] bg-cream px-6 pt-3 pb-8 shadow-[0_-8px_24px_rgb(0_0_0/0.15)]"
            style={{ top: SHEET_TOP }}
          >
            <div aria-hidden="true" className="mx-auto mb-4 h-1 w-10 rounded-full bg-sand" />
            <button
              type="button"
              onClick={() => setForm(null)}
              aria-label="Close"
              className="press absolute top-5 right-5 flex h-9 w-9 items-center justify-center rounded-full bg-sand text-teal-700"
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
            <div className="mx-auto max-w-sm">
              {/* key={form}: switching log-in <-> sign-up replaces the form, which
                  clears it and replays its entrance. */}
              <AuthForm
                key={form}
                title={copy.title}
                subtitle={copy.subtitle}
                submitLabel={copy.submitLabel}
                onSubmit={handleSubmit}
                validate={form === "signup"}
                footer={
                  <button type="button" onClick={() => setForm(copy.switchTo)} className="press inline-block p-2 uppercase hover:underline">
                    {copy.switchLabel}
                  </button>
                }
              />
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
