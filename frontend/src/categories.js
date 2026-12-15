// Small helpers for the list that GET /categories returns.

// "Arsenal" for a team quiz, "Premier League" for a league quiz, or null.
export function categoryName(leagues, leagueId, teamId) {
  const league = leagues.find((l) => l.id === leagueId);
  const team = league?.teams.find((t) => t.id === teamId);
  return team?.name ?? league?.name ?? null;
}
