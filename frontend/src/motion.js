// Shared entrance animations, so every page moves the same way.

// Cards and list rows slide in from the left, one after another (the parent's
// staggerChildren sets the gap). Used on Play home, the pickers and the Table.
export const slideIn = {
  hidden: { opacity: 0, x: -60 },
  shown: { opacity: 1, x: 0, transition: { type: "spring", stiffness: 320, damping: 30 } },
};
