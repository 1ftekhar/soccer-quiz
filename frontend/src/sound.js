// Match sounds: whistles, a goal, a yellow card and the countdown ticks.
//
// Every sound is made in code with the Web Audio API (oscillators and a bit
// of noise), so there are no audio files to download and nothing to license.
//
// iPhone rules this file follows:
//   - Sound can only start after the player has touched the page. unlockAudio()
//     runs on the first tap anywhere, and from then on sounds can play.
//   - Web Audio on an iPhone follows the ring/silent switch: in silent mode
//     the game is silent too, like other apps.
// (No vibration: no iPhone browser supports navigator.vibrate.)
import { useSyncExternalStore } from "react";

const STORAGE_KEY = "extra-time-sound"; // "off" when the player has muted it

let context = null; // created on the first tap, then reused

function audio() {
  if (!soundOn()) return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null; // a very old browser: just stay silent
  if (!context) context = new AudioContextClass();
  if (context.state === "suspended") context.resume();
  return context;
}

// Called on taps until audio is running. Playing one silent sample inside a
// tap is what "unlocks" sound on an iPhone.
export function unlockAudio() {
  const ctx = audio();
  if (!ctx) return;
  const source = ctx.createBufferSource();
  source.buffer = ctx.createBuffer(1, 1, 22050);
  source.connect(ctx.destination);
  source.start(0);
}

// ---- On / off, remembered on this device ----------------------------------------------
const listeners = new Set();

export function soundOn() {
  return localStorage.getItem(STORAGE_KEY) !== "off";
}

export function setSoundOn(on) {
  localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
  if (!on) context?.suspend();
  listeners.forEach((listener) => listener());
}

// A React hook: re-renders whoever uses it when sound is turned on or off.
export function useSoundOn() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    soundOn,
  );
}

// ---- Building blocks -------------------------------------------------------------------------
// A tone that fades in fast and out smoothly, so it doesn't click.
function tone(ctx, { frequency, type = "sine", start = 0, duration, volume = 0.2, slideTo }) {
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.05);
  return osc;
}

// A referee's pea whistle: a high tone with a fast wobble (the pea rattling).
function blast(ctx, start, duration) {
  const osc = tone(ctx, { frequency: 2700, start, duration, volume: 0.12 });
  const wobble = ctx.createOscillator();
  const depth = ctx.createGain();
  wobble.frequency.value = 32;
  depth.gain.value = 140;
  wobble.connect(depth).connect(osc.frequency);
  const t = ctx.currentTime + start;
  wobble.start(t);
  wobble.stop(t + duration + 0.05);
}

// A crowd-like roar: random noise, filtered to a rumble, swelling and fading.
function roar(ctx, duration) {
  const length = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 900;
  filter.Q.value = 0.7;
  const gain = ctx.createGain();
  const t = ctx.currentTime;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.25, t + 0.15);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  noise.connect(filter).connect(gain).connect(ctx.destination);
  noise.start(t);
}

// ---- The sounds the game plays ---------------------------------------------------------------
export const sounds = {
  // One short blast to start the game.
  kickOff() {
    const ctx = audio();
    if (ctx) blast(ctx, 0, 0.35);
  },
  // Short, short, long: the end of the match.
  fullTime() {
    const ctx = audio();
    if (!ctx) return;
    blast(ctx, 0, 0.22);
    blast(ctx, 0.32, 0.22);
    blast(ctx, 0.64, 0.7);
  },
  // A roar and a bright rising chime.
  goal() {
    const ctx = audio();
    if (!ctx) return;
    roar(ctx, 0.9);
    tone(ctx, { frequency: 660, start: 0, duration: 0.18, volume: 0.15, type: "triangle" });
    tone(ctx, { frequency: 990, start: 0.09, duration: 0.3, volume: 0.15, type: "triangle" });
  },
  // A goal that also moves you up a level: the chime climbs one note higher.
  levelUp() {
    const ctx = audio();
    if (!ctx) return;
    roar(ctx, 0.9);
    [660, 880, 1320].forEach((frequency, i) =>
      tone(ctx, { frequency, start: i * 0.09, duration: 0.25, volume: 0.14, type: "triangle" }),
    );
  },
  // A low, falling buzz.
  yellowCard() {
    const ctx = audio();
    if (ctx) tone(ctx, { frequency: 220, slideTo: 140, duration: 0.32, volume: 0.12, type: "square" });
  },
  // A quiet tick for each of the last five seconds.
  tick() {
    const ctx = audio();
    if (ctx) tone(ctx, { frequency: 1500, duration: 0.05, volume: 0.08, type: "square" });
  },
};
