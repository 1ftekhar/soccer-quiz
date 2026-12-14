"""Loads the sample league, teams and questions into the database.

Run it from the backend folder, after `alembic upgrade head`:
    python -m scripts.seed

It is idempotent: running it again only adds what's missing, so it's
always safe to re-run (for example after adding new questions to seed_data.py).
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import DIFFICULTIES, OPTIONS, League, Question, Team
from scripts.seed_data import LEAGUE, QUESTIONS, TEAMS


def check_question(item: dict) -> None:
    """Stops with a clear message if a question in seed_data.py is malformed."""
    text = item["text"]
    if item["difficulty"] not in DIFFICULTIES:
        raise ValueError(f"Unknown difficulty {item['difficulty']!r} in: {text}")
    if len(item["options"]) != 4:
        raise ValueError(f"Needs exactly 4 options: {text}")
    if len(set(item["options"])) != 4:
        raise ValueError(f"Options must all be different: {text}")
    if item["answer"] not in item["options"]:
        raise ValueError(f"Answer {item['answer']!r} is not one of the options: {text}")
    if item["team"] is not None and item["team"] not in TEAMS:
        raise ValueError(f"Unknown team {item['team']!r} in: {text}")


def get_or_create_league(db: Session, name: str) -> League:
    league = db.scalar(select(League).where(League.name == name))
    if league is None:
        league = League(name=name)
        db.add(league)
        db.flush()  # sends the INSERT now, so league.id is available
    return league


def get_or_create_team(db: Session, league: League, name: str) -> Team:
    team = db.scalar(select(Team).where(Team.league_id == league.id, Team.name == name))
    if team is None:
        team = Team(name=name, league_id=league.id)
        db.add(team)
        db.flush()
    return team


def seed(db: Session) -> int:
    """Adds anything missing and returns how many new questions were added.

    It doesn't commit; the caller decides when to save. That keeps this
    function easy to test (the tests roll everything back afterwards).
    """
    for item in QUESTIONS:
        check_question(item)

    league = get_or_create_league(db, LEAGUE)
    teams = {name: get_or_create_team(db, league, name) for name in TEAMS}

    # Question text is unique, so it tells us what's already in the database.
    existing_texts = set(db.scalars(select(Question.text)))

    added = 0
    for item in QUESTIONS:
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

    db.flush()
    return added


def main() -> None:
    with SessionLocal() as db:
        added = seed(db)
        db.commit()  # save everything in one go: all or nothing
        total = db.query(Question).count()
    print(f"Added {added} new questions ({total} in the database).")


if __name__ == "__main__":
    main()
