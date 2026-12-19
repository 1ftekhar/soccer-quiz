// "Flights": an element flies from one page to its place on the next, like the
// League quiz icon flying into the picker's corner badge, or a club's tag
// curling into a ball that is kicked into the quiz's corner.
//
// How it works:
//   1. When you tap, the page calls launch("key", element, options). A copy of
//      the element appears on top of everything, exactly where it was.
//      - options.via: an element on the CURRENT page to fly to first (say, the
//        empty top-right corner). The copy flies there over the old page, and
//        options.onArrive runs when it gets there: that's when the page
//        navigates. So the movement happens before the page changes.
//      - options.kick: fly spinning, in an arc, like a kicked ball.
//      - options.fit: the copy's own SVG scales with it (for the logo ball).
//      - options.ball: a CSS background (from ballColours). The copy is a flat ball in those
//        colours: it curls up from the element's shape, then flies spinning,
//        in an arc, like a kick.
//   2. The new page puts landingRef("key") on the element the flight should
//      become. As soon as it appears, the copy moves onto it (re-measuring
//      every frame, in case it's still moving), the real element appears with a
//      small bounce, and the copy fades away.
//
// Motion's layoutId does something similar, but only when both elements are
// on screen in the same render; our pages load their data first, so the new
// element can appear a moment later. Keeping the copy here bridges that gap.
import { createContext, useCallback, useContext, useRef } from "react";

const FlightContext = createContext(null);

const FLY_MS = 480; // the main flight
const KICK_MS = 700; // a kicked ball: a little longer, for the arc and spin
const CURL_MS = 260; // a tag curling up into a ball
const MAX_WAIT = 4000; // a copy with nowhere to land fades away after this

// How tall the pitch band of the ball reveal's cover is, to match the next
// page's header: a quiz (the default) or the Table with its podium.
const QUIZ_BAND = 170;
export const TABLE_BAND = 300;
export const PICKER_BAND = 140;
export const HOME_BAND = 237;

// Spring-like: fast at first, a tiny overshoot, then settles.
function springOut(t) {
  const c1 = 1.1;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
}
const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const lerp = (a, b, t) => a + (b - a) * t;

const prefersLessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function place(el, r) {
  el.style.left = `${r.left}px`;
  el.style.top = `${r.top}px`;
  el.style.width = `${Math.max(0, r.width)}px`;
  el.style.height = `${Math.max(0, r.height)}px`;
}

function fadeAway(copy) {
  copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: "forwards" }).onfinish = () => copy.remove();
}

// Moves the copy from `from` to wherever getTarget() is now, every frame.
// kick: an arc (it rises first, then moves across), a spin and a growth in
// the middle, like a ball kicked through the air. Otherwise a soft spring.
function fly(copy, from, getTarget, { duration, kick = false, round = false }, done) {
  const start = performance.now();
  function frame(now) {
    const t = Math.min((now - start) / duration, 1);
    const to = getTarget();
    let left, top, width, height;
    if (kick) {
      left = lerp(from.left, to.left, easeInOutCubic(t));
      top = lerp(from.top, to.top, easeOutCubic(t));
      width = lerp(from.width, to.width, t);
      height = lerp(from.height, to.height, t);
      const grow = 1 + 0.3 * Math.sin(Math.PI * t);
      copy.style.transform = `rotate(${720 * easeOutCubic(t)}deg) scale(${grow})`;
    } else {
      const e = springOut(t);
      left = lerp(from.left, to.left, e);
      top = lerp(from.top, to.top, e);
      width = lerp(from.width, to.width, e);
      height = lerp(from.height, to.height, e);
    }
    place(copy, { left, top, width, height });
    if (!round) copy.style.borderRadius = t < 0.5 ? copy.dataset.fromRadius : copy.dataset.toRadius;
    if (t < 1) requestAnimationFrame(frame);
    else done();
  }
  requestAnimationFrame(frame);
}

export function FlightProvider({ children }) {
  // key -> { copy, rect, state: "flying" | "waiting", pendingTarget, timer, round }
  const flights = useRef(new Map());
  const layer = useRef(null);

  const cancel = useCallback((key) => {
    const flight = flights.current.get(key);
    if (!flight) return;
    flights.current.delete(key);
    clearTimeout(flight.timer);
    fadeAway(flight.copy);
  }, []);

  // Moves a waiting copy onto the new page's element and hands over to it.
  const handOver = useCallback((flight, target) => {
    const { copy } = flight;
    const from = copy.getBoundingClientRect();
    copy.dataset.fromRadius = getComputedStyle(copy).borderRadius;
    copy.dataset.toRadius = getComputedStyle(target).borderRadius;
    const to = target.getBoundingClientRect();
    if (Math.hypot(from.left - to.left, from.top - to.top) < 24) {
      // Already on the spot (a ball kicked into the corner): no second move and
      // no bounce, just a soft fade from the copy into the real element.
      fly(copy, from, () => target.getBoundingClientRect(), { duration: 160, round: flight.round }, () => {
        copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: "ease-out", fill: "forwards" }).onfinish = () =>
          copy.remove();
      });
      return;
    }
    target.style.visibility = "hidden";
    fly(copy, from, () => target.getBoundingClientRect(), { duration: FLY_MS, round: flight.round }, () => {
      target.style.visibility = "";
      target.animate([{ transform: "scale(0.9)" }, { transform: "scale(1.06)" }, { transform: "scale(1)" }], {
        duration: 280,
        easing: "ease-out",
      });
      fadeAway(copy);
    });
  }, []);

  const launch = useCallback(
    (key, element, { via, onArrive, ball, kick = false, fit = false } = {}) => {
      const kicked = kick || Boolean(ball);
      if (!element || !layer.current || prefersLessMotion()) {
        onArrive?.();
        return;
      }
      cancel(key);
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);

      let copy;
      if (ball) {
        // A ball in the category's colours, starting in the tag's own shape.
        copy = document.createElement("div");
        copy.style.background = ball;
        copy.style.borderRadius = style.borderRadius;
        copy.style.boxShadow = "0 6px 14px rgb(16 44 47 / 0.25)"; // flat, like the logo: no shading
      } else {
        // A copy of the element itself: same classes, so it looks the same.
        const holder = document.createElement("div");
        holder.innerHTML = element.outerHTML;
        copy = holder.firstElementChild;
        copy.removeAttribute("id");
        copy.style.font = style.font;
        copy.style.color = style.color;
        // fit: a drawing with a fixed size (the logo's SVG) grows and shrinks
        // with the copy, instead of keeping its size and being cropped.
        if (fit) copy.querySelectorAll(":scope > svg").forEach((svg) => Object.assign(svg.style, { width: "100%", height: "100%" }));
      }
      Object.assign(copy.style, {
        position: "fixed",
        margin: "0",
        boxSizing: "border-box",
        opacity: "1",
        visibility: "visible",
        zIndex: "100",
        pointerEvents: "none",
      });
      place(copy, rect);
      layer.current.appendChild(copy);
      element.style.visibility = "hidden";
      window.setTimeout(() => (element.style.visibility = ""), 1500); // in case the page stays

      const flight = { copy, state: "flying", pendingTarget: null, round: kicked };
      flight.timer = window.setTimeout(() => cancel(key), MAX_WAIT);
      flights.current.set(key, flight);

      const arrived = () => {
        flight.state = "waiting";
        onArrive?.();
        if (flight.pendingTarget) handOver(flight, flight.pendingTarget);
      };

      if (!via) {
        // Lift off now; the new page decides where it lands.
        copy.animate([{ transform: "scale(1)" }, { transform: "scale(1.08)" }], { duration: 180, fill: "forwards" });
        arrived();
        return;
      }

      const goVia = (from) =>
        fly(copy, from, () => via.getBoundingClientRect(), { duration: kicked ? KICK_MS : FLY_MS, kick: kicked, round: kicked }, () => {
          copy.style.transform = "";
          arrived();
        });

      copy.dataset.fromRadius = style.borderRadius;
      copy.dataset.toRadius = getComputedStyle(via).borderRadius;
      if (ball) {
        // Curl up: from the tag's shape into a round ball, centred on it.
        const size = Math.min(rect.width, rect.height) + 8;
        const curled = {
          left: rect.left + rect.width / 2 - size / 2,
          top: rect.top + rect.height / 2 - size / 2,
          width: size,
          height: size,
        };
        copy.animate([{ borderRadius: style.borderRadius }, { borderRadius: "50%" }], { duration: CURL_MS, fill: "forwards" });
        fly(copy, rect, () => curled, { duration: CURL_MS, round: true }, () => {
          copy.getAnimations().forEach((a) => a.cancel());
          copy.style.borderRadius = "50%";
          goVia(curled);
        });
      } else {
        goVia(rect);
      }
    },
    [cancel, handOver],
  );

  const land = useCallback(
    (key, target) => {
      const flight = flights.current.get(key);
      if (!flight || !target) return;
      flights.current.delete(key);
      clearTimeout(flight.timer);
      if (flight.state === "waiting") handOver(flight, target);
      else flight.pendingTarget = target; // still on its way: land when it arrives
    },
    [handOver],
  );

  // The ball reveal: a circle grows out of an element (the corner ball) until
  // it covers the screen. It looks like the next page's frame: the striped
  // pitch along the top, cream below. Once covered, the app changes page
  // underneath, and the cover fades away, so the swap itself is never seen.
  // Returns a promise that resolves when the screen is covered.
  const reveal = useCallback((from, { band = QUIZ_BAND } = {}) => {
    if (!from || !layer.current || prefersLessMotion()) return Promise.resolve();
    const r = from.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const reach = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const cover = document.createElement("div");
    Object.assign(cover.style, {
      position: "fixed",
      inset: "0",
      zIndex: "90", // under a flying ball (100), over the page
      pointerEvents: "none",
      background: `repeating-linear-gradient(90deg, var(--color-pitch-stripe) 0 48px, transparent 48px 96px) 0 0 / 100% ${band}px no-repeat, linear-gradient(var(--color-teal-700), var(--color-teal-700)) 0 0 / 100% ${band}px no-repeat, var(--color-cream)`,
    });
    layer.current.appendChild(cover);
    return new Promise((resolve) => {
      cover.animate([{ clipPath: `circle(${r.width / 2}px at ${x}px ${y}px)` }, { clipPath: `circle(${reach}px at ${x}px ${y}px)` }], {
        duration: 480,
        easing: "cubic-bezier(0.6, 0, 0.3, 1)",
        fill: "forwards",
      }).onfinish = () => {
        resolve();
        // The new page renders under the cover; then the cover fades away.
        window.setTimeout(() => {
          cover.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: "ease-out", fill: "forwards" }).onfinish = () =>
            cover.remove();
        }, 90);
      };
    });
  }, []);

  return (
    <FlightContext.Provider value={{ launch, land, cancel, reveal }}>
      {children}
      <div ref={layer} aria-hidden="true" />
    </FlightContext.Provider>
  );
}

const noop = () => {};

// launch(key, element, { via, onArrive, kick, ball }): call it when the element is tapped.
export function useLaunch() {
  return useContext(FlightContext)?.launch ?? ((key, element, options) => options?.onArrive?.());
}

// reveal(element, { band }): the ball reveal; resolves when the screen is covered.
export function useReveal() {
  return useContext(FlightContext)?.reveal ?? (() => Promise.resolve());
}

// cancel(key): drop a flight (say, the request it was waiting for failed).
export function useCancelFlight() {
  return useContext(FlightContext)?.cancel ?? noop;
}

// landingRef(key): put it on the element a flight should land on.
export function useLandingRef(key) {
  const land = useContext(FlightContext)?.land;
  return useCallback(
    (element) => {
      // Wait a frame so the page has laid itself out before we measure.
      if (element && land) requestAnimationFrame(() => land(key, element));
    },
    [key, land],
  );
}

// A ball's colours: the category's colour and trim in quarters, like a
// classic panelled ball.
export function ballColours(colour, trim) {
  // A flat ball drawn like the Extra Time logo's (a centre pentagon and five
  // seams), in the category's two colours: the ball in its main colour, the
  // pentagon and seams in the second. As an SVG image over a plain fill, so it
  // still looks right while the tag is curling up from its own shape.
  const a = colour ?? "#1d4d52";
  const b = trim ?? "#ffffff";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 40 40"><circle r="20" fill="${a}"/><path d="M0 -9 l8.6 6.2 -3.3 10.1 h-10.6 l-3.3 -10.1 z" fill="${b}"/><path d="M0 -9 v-9 M8.6 -2.8 l8.4 -2.8 M5.3 7.3 l5.2 7.2 M-5.3 7.3 l-5.2 7.2 M-8.6 -2.8 l-8.4 -2.8" stroke="${b}" stroke-width="1.6" stroke-linecap="round" fill="none"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") center / contain no-repeat, ${a}`;
}
