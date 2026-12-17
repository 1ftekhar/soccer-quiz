// Small helpers for the list that GET /categories returns.
import { api } from "./api.js";

// The list changes only when questions are seeded, so we keep the last copy:
// a page can show it at once (no wait) while a fresh copy loads.
let cached = null;
export function loadCategories() {
  return api("/categories").then((data) => {
    cached = data;
    return data;
  });
}
export const cachedCategories = () => cached;

// "Arsenal" for a team quiz, "Premier League" for a league quiz, or null.
// The quiz's category colours, for the ball in the quiz's corner: the club's,
// or the league's for a league quiz. Null until the list is loaded.
export function categoryBall(leagues, leagueId, teamId) {
  const league = leagues.find((l) => l.id === leagueId);
  const item = league?.teams.find((t) => t.id === teamId) ?? league;
  return item ? { colour: item.colour, trim: item.secondary_colour } : null;
}

export function categoryName(leagues, leagueId, teamId) {
  const league = leagues.find((l) => l.id === leagueId);
  const team = league?.teams.find((t) => t.id === teamId);
  return team?.name ?? league?.name ?? null;
}
