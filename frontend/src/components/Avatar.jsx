// A round avatar with a player's initials. The colour comes from the
// username, so each player keeps the same colour everywhere.
const COLOURS = ["#1D4D52", "#D9826F", "#2F8F5B", "#9C4A38", "#2C6A70", "#B35F4C", "#6E7F80"];

function colourFor(username) {
  // A simple "hash": add up the character codes, then pick a colour by remainder.
  let total = 0;
  for (const character of username) total += character.codePointAt(0);
  return COLOURS[total % COLOURS.length];
}

export default function Avatar({ username, size = 40, className = "" }) {
  return (
    <span
      aria-hidden="true" // the username is always written next to it
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.36, background: colourFor(username) }}
    >
      {username.slice(0, 2).toUpperCase()}
    </span>
  );
}
