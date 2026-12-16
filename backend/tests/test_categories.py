"""Tests for GET /categories."""

from sqlalchemy import event

from app.models import League, Question, Team
from app.quiz_engine import MIN_QUESTIONS_TO_PLAY
from scripts.seed import seed
from scripts.seed_data import LEAGUES


def by_name(items):
    return {item["name"]: item for item in items}


def add_questions(db, league, count, team=None):
    """Adds `count` easy questions to a league (or to one of its teams)."""
    already = db.query(Question).count()  # so every new text is unique
    for i in range(already, already + count):
        db.add(
            Question(
                text=f"Test question {i}?",
                option_a="a", option_b="b", option_c="c", option_d="d", correct_option="A",
                league_id=league.id, team_id=team.id if team else None,
                difficulty="easy", seed_difficulty="easy",
            )
        )
    db.flush()


def test_categories_is_empty_when_there_are_no_leagues(client):
    response = client.get("/categories")

    assert response.status_code == 200
    assert response.json() == []


def test_categories_lists_the_five_leagues_in_order(client, db):
    seed(db)

    response = client.get("/categories")

    assert response.status_code == 200
    leagues = response.json()
    assert [league["name"] for league in leagues] == ["Premier League", "La Liga", "Bundesliga", "Serie A", "Ligue 1"]
    assert [team["name"] for team in leagues[0]["teams"]] == [
        "Arsenal",
        "Brighton & Hove Albion",
        "Chelsea",
        "Liverpool",
        "Manchester City",
        "Manchester United",
        "Tottenham Hotspur",
    ]
    assert sum(len(league["teams"]) for league in leagues) == 18


def test_categories_response_shape(client, db):
    seed(db)

    league = client.get("/categories").json()[0]

    assert set(league) == {
        "id", "name", "country", "short_name", "colour", "secondary_colour",
        "question_count", "playable", "teams",
    }
    assert set(league["teams"][0]) == {
        "id", "name", "short_name", "colour", "secondary_colour", "question_count", "playable",
    }
    assert league["country"] == "England"
    assert by_name(league["teams"])["Arsenal"]["short_name"] == "ARS"


def test_seeded_counts_match_the_league_files(client, db):
    # Compared with the data files, so adding a batch of questions needs no test change.
    seed(db)

    leagues = by_name(client.get("/categories").json())

    for data in LEAGUES:
        league = leagues[data.LEAGUE["name"]]
        # A league quiz uses only the league-wide questions, not its clubs'.
        assert league["question_count"] == sum(1 for q in data.QUESTIONS if q["team"] is None)
        assert league["playable"] == (len(data.QUESTIONS) >= MIN_QUESTIONS_TO_PLAY)
        for team in league["teams"]:
            expected = sum(1 for item in data.QUESTIONS if item["team"] == team["name"])
            assert team["question_count"] == expected, team["name"]
            assert team["playable"] == (expected >= MIN_QUESTIONS_TO_PLAY), team["name"]


def test_playable_needs_ten_active_questions(client, db):
    league = League(name="Test League")
    db.add(league)
    db.flush()
    add_questions(db, league, 9)

    assert client.get("/categories").json()[0]["playable"] is False

    add_questions(db, league, 1)
    assert client.get("/categories").json()[0]["playable"] is True

    db.query(Question).filter(Question.league_id == league.id).first().is_active = False  # retire one
    db.flush()
    assert client.get("/categories").json()[0]["playable"] is False


def test_categories_sorts_leagues_by_position_and_teams_by_name(client, db):
    la_liga = League(name="La Liga", position=2)
    premier = League(name="Premier League", position=1)
    db.add_all([premier, la_liga])
    db.flush()
    db.add_all(
        [
            Team(name="Sevilla", league_id=la_liga.id),
            Team(name="Barcelona", league_id=la_liga.id),
            Team(name="Chelsea", league_id=premier.id),
        ]
    )
    db.flush()

    leagues = client.get("/categories").json()

    assert [league["name"] for league in leagues] == ["Premier League", "La Liga"]
    assert [team["name"] for team in leagues[0]["teams"]] == ["Chelsea"]
    assert [team["name"] for team in leagues[1]["teams"]] == ["Barcelona", "Sevilla"]


def test_categories_does_not_need_login(client):
    # No Authorization header at all, and still a 200.
    assert client.get("/categories").status_code == 200


def test_categories_uses_a_fixed_number_of_queries(client, db):
    """Guards against the "N+1 queries" problem: adding leagues mustn't add queries."""
    for i in range(5):
        league = League(name=f"League {i}")
        db.add(league)
        db.flush()
        db.add(Team(name=f"Team {i}", league_id=league.id))
    db.flush()
    db.expire_all()  # forget cached objects, so the endpoint really queries

    statements = []

    def count_statement(*args):
        statements.append(args)

    connection = db.connection()
    event.listen(connection, "before_cursor_execute", count_statement)
    try:
        client.get("/categories")
    finally:
        event.remove(connection, "before_cursor_execute", count_statement)

    # Leagues, all their teams, question counts per league and per team:
    # 4 queries, however many leagues there are.
    assert len(statements) == 4
