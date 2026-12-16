"""The quiz content, as plain Python data: one file per league.

Each league file has:
- LEAGUE:    {"name", "country", "position", "short_name", "colour", "secondary_colour"}
             (position: its place in lists, 1 = first; the code and colours are its
             tag on screen: we use the country's code and flag colours, not league branding)
- TEAMS:     [{"name", "short_name", "colour", "secondary_colour"}, ...]  (the club tag on screen)
- QUESTIONS: [{"team", "difficulty", "text", "options", "answer"}, ...]
             "team" is one of TEAMS' names, or None for a league-wide question.

Rules for questions:
- Aim at a fan who started watching around 2010: each category has 60
  questions (24 easy, 21 medium, 15 hard), and at least 48 are about 2009-2025.
  More questions per category means fewer repeats from game to game.
  Older history only when it's famous (the Invincibles, Istanbul 2005).
- Easy means a casual fan gets it instantly; hard means a keen fan gets it,
  with no obscure players, dates or figures.
- Removing a question from a file retires it (the seed sets is_active = false
  and keeps its answer history); changing its level updates it.
- Use facts that won't go out of date: history, records, trophies, past seasons.
  Avoid current managers, squads, or anything that could change, including
  "most ever" records that an active player could still break.
- Every wrong option must be clearly wrong, yet believable.
- Check every answer against a source (Wikipedia) before adding it.
- `answer` must be exactly one of the four `options` (the seed script checks this).
- Vary where the correct answer sits, so it isn't always option A.
- Question texts must be unique across every league.

To add a league: write its file, then add it to LEAGUES below.
"""

from scripts.seed_data import bundesliga, la_liga, ligue_1, premier_league, serie_a

LEAGUES = [premier_league, la_liga, bundesliga, serie_a, ligue_1]

# Every question in every league, for checks that look across all of them.
ALL_QUESTIONS = [question for league in LEAGUES for question in league.QUESTIONS]
