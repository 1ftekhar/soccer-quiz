// A page that doesn't exist: flagged offside.
import { motion } from "motion/react";
import { Link } from "react-router";

import PitchHeader from "../components/PitchHeader.jsx";
import ScoreBug from "../components/ScoreBug.jsx";

export default function NotFoundPage() {
  return (
    <section>
      <PitchHeader markings="box" className="pb-8">
        <ScoreBug segments={[{ label: "Offside" }, { value: "404", tone: "coral" }]} />
        <motion.h1
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          className="mt-8 font-score text-[52px] leading-[0.95] tracking-wide"
        >
          Off the pitch
        </motion.h1>
      </PitchHeader>
      <p className="mt-6 text-[15px] text-muted">The page you were after isn't here. The linesman's flag is up.</p>
      <Link
        to="/"
        className="press mt-4 inline-block font-label text-sm tracking-[0.14em] text-teal-700 uppercase hover:underline"
      >
        Back to the home page
      </Link>
    </section>
  );
}
