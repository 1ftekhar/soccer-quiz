// The speaker button: turns the match sounds on or off. The choice is
// remembered on this device (see sound.js).
import { motion } from "motion/react";

import { setSoundOn, sounds, useSoundOn } from "../sound.js";
import { Icon } from "./ui.jsx";

export default function SoundToggle({ className = "" }) {
  const on = useSoundOn();
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.85 }}
      onClick={() => {
        setSoundOn(!on);
        if (!on) sounds.tick(); // a little click, so you hear that sound is back
      }}
      aria-pressed={on}
      aria-label={on ? "Sound on. Tap to mute" : "Sound off. Tap to turn on"}
      className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
        on ? "bg-teal-50 text-teal-700" : "bg-sand/60 text-muted"
      } ${className}`}
    >
      <Icon name={on ? "soundOn" : "soundOff"} className="h-[18px] w-[18px]" />
    </motion.button>
  );
}
