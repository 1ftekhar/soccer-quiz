import { motion } from "motion/react";
import { Link } from "react-router";

export default function NotFoundPage() {
  return (
    <section className="pt-10 text-center">
      <motion.p
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 14 }}
        className="font-serif text-[72px] leading-none text-coral-500"
      >
        404
      </motion.p>
      <h1 className="mt-3 font-serif text-[30px]">Page not found</h1>
      <p className="mt-1 text-sm text-muted">That page is off the pitch.</p>
      <Link to="/" className="press mt-5 inline-block p-2 text-sm font-medium text-teal-700 hover:underline">
        Back to the home page
      </Link>
    </section>
  );
}
