// Small building blocks shared by every redesigned screen: pill buttons, pill
// text fields, a sliding two-way toggle and a bottom sheet. Every one reacts
// when tapped.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";

// ---- Buttons -------------------------------------------------------------------
const BUTTON_STYLES = {
  primary: "bg-teal-700 text-white hover:bg-teal-800",
  accent: "bg-coral-500 text-white hover:bg-coral-700",
  outline: "border-[1.5px] border-teal-700 text-teal-700 hover:bg-teal-50",
  light: "bg-white text-teal-800 hover:bg-cream",
  card: "bg-card text-teal-900 hover:brightness-95", // referee yellow
};

// The ripple: a circle that grows out from where you tapped, then fades.
function addRipple(event) {
  const button = event.currentTarget;
  const box = button.getBoundingClientRect();
  const size = Math.max(box.width, box.height);
  const ripple = document.createElement("span");
  ripple.className = "ripple";
  ripple.style.width = ripple.style.height = `${size}px`;
  // A keyboard "click" has no pointer position: grow from the middle.
  const x = event.clientX ? event.clientX - box.left : box.width / 2;
  const y = event.clientY ? event.clientY - box.top : box.height / 2;
  ripple.style.left = `${x - size / 2}px`;
  ripple.style.top = `${y - size / 2}px`;
  button.appendChild(ripple);
  ripple.addEventListener("animationend", () => ripple.remove());
}

export function Button({ variant = "primary", className = "", onClick, children, ...props }) {
  return (
    <button
      type="button"
      {...props}
      onClick={(event) => {
        addRipple(event);
        onClick?.(event);
      }}
      className={`press relative w-full overflow-hidden rounded-full px-6 py-3.5 font-label text-[15px] font-medium tracking-[0.14em] uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral-500 disabled:opacity-60 ${BUTTON_STYLES[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

// ---- Icons (inline SVG: no icon library needed for a handful) ---------------------
const ICON_PATHS = {
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z",
  eye: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  eyeOff: "M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 4.4-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2",
  play: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM10 8.5v7l5.5-3.5z",
  trophy: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4",
  info: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-5.5V11m0-3.5h.01",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-15v5l3 2",
  chevron: "M9 6l6 6-6 6",
  logout: "M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l4-4-4-4M14 12H4",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7",
  star: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z",
  arrowUp: "M12 19V5M6 11l6-6 6 6",
  arrowDown: "M12 5v14M6 13l6 6 6-6",
  crown: "M4 18h16M5 15 3.5 7l5 3.5L12 5l3.5 5.5 5-3.5L19 15z",
  soundOn: "M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11",
  soundOff: "M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9.5l5 5M21 9.5l-5 5",
  // The Play home page and the tab bar.
  flag: "M5 21V4M5 4h11l-2 4 2 4H5",
  shirt: "M8 3 4 5 2 10l3.5 1.5L6 10v11h12V10l.5 1.5L22 10l-2-5-4-2c-1 1.5-2.4 2-4 2s-3-.5-4-2Z",
  podium: "M9 21V9h6v12M3 21v-7h6M15 21v-5h6v5M2 21h20M12 3.5l.8 1.6 1.8.3-1.3 1.2.3 1.8-1.6-.8-1.6.8.3-1.8-1.3-1.2 1.8-.3z",
  ball: "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M12 8.5l3.3 2.4-1.3 3.9h-4l-1.3-3.9zM12 8.5V3.2M15.3 10.9l5-1.6M14 14.8l3 4.2M10 14.8l-3 4.2M8.7 10.9l-5-1.6",
  whistle: "M9 19a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm4-8.5L21 7v4.5h-6.5M9 14h.01",
};

export function Icon({ name, className = "h-5 w-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

// ---- Text fields -----------------------------------------------------------------
// A pill-shaped input with an icon on the left. For passwords, an eye button
// on the right shows or hides what's typed.
export function TextField({ icon, label, hint, type = "text", ...inputProps }) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";

  return (
    <div>
      <label className="flex h-12 items-center gap-2 rounded-full border-[1.5px] border-sand bg-white px-4 transition-colors focus-within:border-teal-700">
        <span className="text-muted">
          <Icon name={icon} />
        </span>
        <input
          {...inputProps}
          type={isPassword && visible ? "text" : type}
          aria-label={label}
          placeholder={label}
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-muted focus:outline-none"
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            aria-label={visible ? "Hide password" : "Show password"}
            className="press rounded-full p-1 text-muted hover:text-teal-700"
          >
            <Icon name={visible ? "eye" : "eyeOff"} />
          </button>
        )}
      </label>
      {hint && <p className="mt-1.5 px-4 text-xs text-muted">{hint}</p>}
    </div>
  );
}

// ---- Two-way toggle (Leagues / Teams) -------------------------------------------------
// The teal highlight slides to the option you pick. Motion's "layoutId" does
// that: when an element with the same layoutId appears somewhere else, Motion
// animates it from its old position to the new one. `id` must be unique on the page.
export function SegmentedToggle({ id, options, value, onChange }) {
  return (
    <div role="tablist" className="flex rounded-full bg-teal-50 p-1">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(option.value)}
            className="press relative flex-1 rounded-full py-2.5 font-label text-[13px] font-medium tracking-[0.14em] uppercase"
          >
            {selected && (
              <motion.span
                layoutId={id}
                className="absolute inset-0 rounded-full bg-teal-700"
                transition={{ type: "spring", stiffness: 500, damping: 35 }}
              />
            )}
            <span className={`relative transition-colors ${selected ? "text-white" : "text-teal-700"}`}>
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ---- Bottom sheet ------------------------------------------------------------------------
// A panel that slides up from the bottom over a dimmed page. Tapping the dim
// area or pressing Escape closes it. AnimatePresence lets the sheet animate
// *out* before React removes it, which plain CSS can't do.
export function BottomSheet({ open, onClose, label, children }) {
  useEffect(() => {
    if (!open) return;
    function closeOnEscape(event) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <motion.div
            className="absolute inset-0 bg-ink/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={label}
            className="relative w-full max-w-md rounded-t-[28px] bg-white px-6 pt-3 pb-8"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
          >
            <div className="mx-auto mb-5 h-1.5 w-10 rounded-full bg-sand" />
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
