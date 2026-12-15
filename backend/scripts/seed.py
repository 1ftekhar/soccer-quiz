"""Loads the leagues, clubs and questions from scripts/seed_data/ into the database.

Run it from the backend folder, after `alembic upgrade head`:
    python -m scripts.seed

It is idempotent: running it again only adds what's missing (and updates a
league's or club's details if they changed), so it's always safe to re-run,
for example after adding a batch of questions to one league's file.
"""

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


def seed(db: Session, leagues: list[ModuleType] = LEAGUES) -> int:
    """Adds anything missing and returns how many new questions were added.

    It doesn't commit; the caller decides when to save. That keeps this
    function easy to test (the tests roll everything back afterwards).
    """
    # Check every file first, so a mistake stops the seed before it writes anything.
    for data in leagues:
        team_names = [team["name"] for team in data.TEAMS]
        for item in data.QUESTIONS:
            check_question(item, team_names)

    # Question text is unique, so it tells us what's already in the database.
    existing_texts = set(db.scalars(select(Question.text)))

    added = 0
    for data in leagues:
        added += seed_league(db, data, existing_texts)
    db.flush()
    return added


def seed_league(db: Session, data: ModuleType, existing_texts: set[str]) -> int:
    """Seeds one league file; returns how many new questions it added."""
    league = upsert_league(db, data.LEAGUE)
    teams = {team["name"]: upsert_team(db, league, team) for team in data.TEAMS}

    added = 0
    for item in data.QUESTIONS:
        if item["text"] in existing_texts:
            continue

        options = item["options"]
        # Turn the answer text into its letter: position 0 -> "A", 1 -> "B", ...
        correct_option = OPTIONS[options.index(item["answer"])]
        team = teams[item["team"]] if item["team"] else None

        db.add(
            Question(
                text=item["text"],
                option_a=options[0],
                option_b=options[1],
                option_c=options[2],
                option_d=options[3],
                correct_option=correct_option,
                league_id=league.id,
                team_id=team.id if team else None,
                difficulty=item["difficulty"],
                seed_difficulty=item["difficulty"],
            )
        )
        added += 1
    return added


def main() -> None:
    with SessionLocal() as db:
        added = seed(db)
        db.commit()  # save everything in one go: all or nothing
        total = db.query(Question).count()
    print(f"Added {added} new questions ({total} in the database).")


if __name__ == "__main__":
    main()
