// The top of a "matchday" screen: a teal pitch with mown stripes and faint
// white pitch lines, full width, with the small animated Extra Time logo in
// the top-right corner. Whatever you put inside sits on the pitch.
//
// Everything is CSS and one small SVG: no image files to download.

import { useLandingRef } from "./Flight.jsx";
import Logo from "./Logo.jsx";

// Which pitch lines to draw. Each screen picks one, so they don't all look alike.
const MARKINGS = {
  // The centre circle and halfway line, cut off by the bottom edge.
  centre: (
    <>
      <line x1="0" y1="200" x2="400" y2="200" />
      <circle cx="200" cy="200" r="70" />
    </>
  ),
  // A penalty box and the arc in front of it, along the top edge.
  box: (
    <>
      <rect x="110" y="-2" width="180" height="62" />
      <rect x="160" y="-2" width="80" height="22" />
      <path d="M165 60 A45 45 0 0 0 235 60" />
    </>
  ),
};

// logo: true for the spinning ball, false for none (the Play home and the
// log-in screen), or any element to put in the corner instead (the pickers
// show a RingBadge).
// cornerRef: with logo={false}, an empty spot in the corner that a flight can
// fly to before the page changes (Play home's icons and Quick play's ball).
// ball: { colour, trim } paints the corner ball in a category's colours (the quiz).
export default function PitchHeader({ markings = "centre", logo = true, ball = null, cornerRef, className = "", children }) {
  // A ball kicked from another page (Quick play, or a picked league or club) lands here.
  const landBall = useLandingRef("corner-ball");
  return (
    <header
      // -mx-5 -mt-8: stretch past the page's padding, to the screen's edges.
      className={`relative -mx-5 -mt-8 overflow-hidden bg-teal-700 px-5 pt-4 pb-6 text-white ${className}`}
      style={{
        // The mown stripes: bands of two greens, 48px wide, repeating.
        backgroundImage:
          "repeating-linear-gradient(90deg, var(--color-pitch-stripe) 0 48px, transparent 48px 96px)",
      }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 400 200"
        // slice: fill the header and crop, so the circle stays round on any width.
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full"
        fill="none"
        stroke="white"
        strokeOpacity="0.28"
        strokeWidth="2"
      >
        {MARKINGS[markings]}
      </svg>
      {logo && (
        // Decorative here: the app's name is already in the browser tab.
        <div aria-hidden="true" className="absolute top-2.5 right-3.5">
          {logo === true ? (
            <span ref={landBall} data-corner-ball className="block rounded-full">
              <Logo size={50} animated ball={ball} />
            </span>
          ) : (
            logo
          )}
        </div>
      )}
      {!logo && cornerRef && <div ref={cornerRef} aria-hidden="true" className="absolute top-2.5 right-3.5 h-[50px] w-[50px] rounded-full" />}
      {/* The first row (score bug, buttons) stops short of the logo's corner. */}
      <div className={`relative ${logo ? "[&>*:first-child]:pr-14" : ""}`}>{children}</div>
    </header>
  );
}
