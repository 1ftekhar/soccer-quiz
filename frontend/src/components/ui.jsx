// Small building blocks shared by every redesigned screen: pill buttons and
// pill text fields. Every one reacts when tapped.
import { useState } from "react";

// ---- Buttons -------------------------------------------------------------------
const BUTTON_STYLES = {
  primary: "bg-teal-700 text-white hover:bg-teal-800",
  accent: "bg-coral-500 text-white hover:bg-coral-700",
  outline: "border-[1.5px] border-teal-700 text-teal-700 hover:bg-teal-50",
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
      className={`press relative w-full overflow-hidden rounded-full px-6 py-3.5 text-[15px] font-medium disabled:opacity-60 ${BUTTON_STYLES[variant]} ${className}`}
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
