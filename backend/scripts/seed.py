"""Loads the leagues, clubs and questions from scripts/seed_data/ into the database.

Run it from the backend folder, after `alembic upgrade head`:
    python -m scripts.seed

The league files are the source of truth, and it's safe to run again and again:
- a question that's new in a file is added;
- a question already in the database is updated if its file changed it (its
  level, options, answer or club);
- a question that was removed from its file is retired (is_active = false),
  not deleted, so the answers players already gave to it are kept.
"""

from dataclasses import dataclass
from types import ModuleType

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import DIFFICULTIES, OPTIONS, League, Question, Team
from scripts.seed_data import LEAGUES


def check_question(item: dict, team_names: list[str]) -> None:
    """Stops with a clear message if a question in a league file is malformed."""
    text = item["text"]
    if item["difficulty"] not in DIFFICULTIES:
        raise ValueError(f"Unknown difficulty {item['difficulty']!r} in: {text}")
    if len(item["options"]) != 4:
        raise ValueError(f"Needs exactly 4 options: {text}")
    if len(set(item["options"])) != 4:
        raise ValueError(f"Options must all be different: {text}")
    if item["answer"] not in item["options"]:
        raise ValueError(f"Answer {item['answer']!r} is not one of the options: {text}")
    if item["team"] is not None and item["team"] not in team_names:
        raise ValueError(f"Unknown team {item['team']!r} in: {text}")


def upsert_league(db: Session, details: dict) -> League:
    """Finds the league by name (or creates it) and sets its details."""
    league = db.scalar(select(League).where(League.name == details["name"]))
    if league is None:
        league = League(name=details["name"])
        db.add(league)
    league.country = details["country"]
    league.position = details["position"]
    league.short_name = details["short_name"]
    league.colour = details["colour"]
    league.secondary_colour = details["secondary_colour"]
    db.flush()  # sends the INSERT/UPDATE now, so league.id is available
    return league


def upsert_team(db: Session, league: League, details: dict) -> Team:
    """Finds the club in this league by name (or creates it) and sets its details."""
    team = db.scalar(select(Team).where(Team.league_id == league.id, Team.name == details["name"]))
    if team is None:
        team = Team(name=details["name"], league_id=league.id)
        db.add(team)
    team.short_name = details["short_name"]
    team.colour = details["colour"]
    team.secondary_colour = details["secondary_colour"]
    db.flush()
    return team


@dataclass
class SeedResult:
    added: int = 0
    updated: int = 0
    retired: int = 0


def seed(db: Session, leagues: list[ModuleType] = LEAGUES) -> SeedResult:
    """Makes the database match the league files, and says what it changed.

    It doesn't commit; the caller decides when to save. That keeps this
    function easy to test (the tests roll everything back afterwards).
    """
    # Check every file first, so a mistake stops the seed before it writes anything.
    for data in leagues:
        team_names = [team["name"] for team in data.TEAMS]
        for item in data.QUESTIONS:
            check_question(item, team_names)

    # Question text is unique, so it's how a file's question finds its row.
    existing = {question.text: question for question in db.scalars(select(Question))}

    result = SeedResult()
    league_ids = []
    for data in leagues:
        league_ids.append(seed_league(db, data, existing, result))

    # Retire what the files no longer have (only in the leagues seeded here).
    in_files = {item["text"] for data in leagues for item in data.QUESTIONS}
    for question in existing.values():
        if question.league_id in league_ids and question.text not in in_files and question.is_active:
            question.is_active = False
            result.retired += 1
    db.flush()
    return result


def question_fields(item: dict, league: League, teams: dict[str, Team]) -> dict:
    """The columns a file's question sets, ready for a Question row."""
    options = item["options"]
    team = teams[item["team"]] if item["team"] else None
    return {
        "option_a": options[0],
        "option_b": options[1],
        "option_c": options[2],
        "option_d": options[3],
        # Turn the answer text into its letter: position 0 -> "A", 1 -> "B", ...
        "correct_option": OPTIONS[options.index(item["answer"])],
        "league_id": league.id,
        "team_id": team.id if team else None,
        "difficulty": item["difficulty"],
        "seed_difficulty": item["difficulty"],
        "is_active": True,
    }


def seed_league(db: Session, data: ModuleType, existing: dict[str, Question], result: SeedResult) -> int:
    """Seeds one league file, counting into `result`; returns the league's id."""
    league = upsert_league(db, data.LEAGUE)
    teams = {team["name"]: upsert_team(db, league, team) for team in data.TEAMS}

    for item in data.QUESTIONS:
        fields = question_fields(item, league, teams)
        question = existing.get(item["text"])
        if question is None:
            db.add(Question(text=item["text"], **fields))
            result.added += 1
            continue
        # Already there: copy over anything the file changed.
        changed = {name: value for name, value in fields.items() if getattr(question, name) != value}
        for name, value in changed.items():
            setattr(question, name, value)
        if changed:
            result.updated += 1
    return league.id


def main() -> None:
    with SessionLocal() as db:
        result = seed(db)
        db.commit()  # save everything in one go: all or nothing
        active = db.query(Question).filter(Question.is_active).count()
    print(
        f"Added {result.added}, updated {result.updated}, retired {result.retired} questions "
        f"({active} in play)."
    )


if __name__ == "__main__":
    main()
