"""Tests for GET /categories."""

from sqlalchemy import event

from app.models import League, Team
from scripts.seed import seed


def test_categories_is_empty_when_there_are_no_leagues(client):
    response = client.get("/categories")

    assert response.status_code == 200
    assert response.json() == []


def test_categories_lists_seeded_league_and_teams(client, db):
    seed(db)

    response = client.get("/categories")

    assert response.status_code == 200
    leagues = response.json()
    assert len(leagues) == 1
    assert leagues[0]["name"] == "Premier League"
    assert [team["name"] for team in leagues[0]["teams"]] == [
        "Arsenal",
        "Liverpool",
        "Manchester City",
        "Manchester United",
    ]


def test_categories_response_shape(client, db):
    seed(db)

    league = client.get("/categories").json()[0]

    assert set(league) == {"id", "name", "teams"}
    assert set(league["teams"][0]) == {"id", "name"}


def test_categories_sorts_leagues_and_teams_by_name(client, db):
    la_liga = League(name="La Liga")
    premier = League(name="Premier League")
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

    assert [league["name"] for league in leagues] == ["La Liga", "Premier League"]
    assert [team["name"] for team in leagues[0]["teams"]] == ["Barcelona", "Sevilla"]
    assert [team["name"] for team in leagues[1]["teams"]] == ["Chelsea"]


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

    # 1 query for the leagues + 1 for all their teams, however many leagues.
    assert len(statements) == 2
