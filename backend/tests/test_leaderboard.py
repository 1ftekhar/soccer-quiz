"""Tests for GET /leaderboard."""

from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select

from app.models import League, Question, QuizSession, Team, User

START = datetime(2026, 1, 1, 12, 0, tzinfo=UTC)


# --- Helpers ------------------------------------------------------------------
@pytest.fixture
def ids(seeded):
    """The seeded league's id and a couple of team ids."""
    return {
        "league": seeded.scalar(select(League.id)),
        "arsenal": seeded.scalar(select(Team.id).where(Team.name == "Arsenal")),
        "liverpool": seeded.scalar(select(Team.id).where(Team.name == "Liverpool")),
    }


def make_user(db, username):
    user = User(username=username, password_hash="not-a-real-hash")
    db.add(user)
    db.flush()
    return user


def make_quiz(db, user, league_id, score, minutes_after_start=0, team_id=None,
              status="finished", highest_level="medium", mode="timed"):
    """Inserts a quiz with an exact score and finish time."""
    finished = status == "finished"
    quiz = QuizSession(
        user_id=user.id,
        league_id=league_id,
        team_id=team_id,
        score=score,
        status=status,
        mode=mode,
        deadline_at=START + timedelta(seconds=90) if mode == "timed" else None,
        highest_level=highest_level,
        questions_answered=10 if finished else 4,
        finished_at=START + timedelta(minutes=minutes_after_start) if finished else None,
    )
    db.add(quiz)
    db.flush()
    return quiz


def board(client, **params):
    response = client.get("/leaderboard", params=params)
    assert response.status_code == 200
    return response.json()


def names(entries):
    return [entry["username"] for entry in entries]


# --- Basics -------------------------------------------------------------------
def test_empty_leaderboard(client):
    assert board(client) == []


def test_leaderboard_does_not_need_login(client):
    assert client.get("/leaderboard").status_code == 200


def test_entries_are_ranked_by_score(client, seeded, ids):
    for name, score in [("sam", 12), ("alex", 19), ("jo", 7)]:
        make_quiz(seeded, make_user(seeded, name), ids["league"], score)

    entries = board(client)

    assert names(entries) == ["alex", "sam", "jo"]
    assert [e["rank"] for e in entries] == [1, 2, 3]
    assert [e["score"] for e in entries] == [19, 12, 7]


def test_entry_shape_reveals_nothing_private(client, seeded, ids):
    make_quiz(seeded, make_user(seeded, "alex"), ids["league"], 10, highest_level="hard")

    entry = board(client)[0]

    assert set(entry) == {"rank", "username", "score", "highest_level", "finished_at"}
    assert entry["highest_level"] == "hard"


def test_unfinished_quizzes_are_left_out(client, seeded, ids):
    alex = make_user(seeded, "alex")
    make_quiz(seeded, alex, ids["league"], score=20, status="in_progress")

    assert board(client) == []


# --- Best score per player ----------------------------------------------------
def test_old_classic_quizzes_are_left_out(client, seeded, ids):
    # Version 1's 10-question scores can't be compared with timed ones.
    make_quiz(seeded, make_user(seeded, "veteran"), ids["league"], score=21, mode="classic")
    make_quiz(seeded, make_user(seeded, "newcomer"), ids["league"], score=5)

    assert names(board(client)) == ["newcomer"]


def test_each_player_appears_once_with_their_best_score(client, seeded, ids):
    alex, sam = make_user(seeded, "alex"), make_user(seeded, "sam")
    make_quiz(seeded, alex, ids["league"], 12)
    make_quiz(seeded, alex, ids["league"], 19)  # alex's best
    make_quiz(seeded, alex, ids["league"], 15)
    make_quiz(seeded, sam, ids["league"], 16)

    entries = board(client)

    assert [(e["username"], e["score"]) for e in entries] == [("alex", 19), ("sam", 16)]


def test_tie_goes_to_whoever_scored_first(client, seeded, ids):
    early, late = make_user(seeded, "early_bird"), make_user(seeded, "late_comer")
    make_quiz(seeded, late, ids["league"], 15, minutes_after_start=30)
    make_quiz(seeded, early, ids["league"], 15, minutes_after_start=5)

    assert names(board(client)) == ["early_bird", "late_comer"]


def test_players_own_tie_uses_their_earliest_quiz(client, seeded, ids):
    alex = make_user(seeded, "alex")
    make_quiz(seeded, alex, ids["league"], 15, minutes_after_start=50)
    make_quiz(seeded, alex, ids["league"], 15, minutes_after_start=10)

    entry = board(client)[0]

    assert entry["finished_at"].startswith("2026-01-01T12:10")


# --- Limit --------------------------------------------------------------------
def test_default_limit_is_ten(client, seeded, ids):
    for i in range(12):
        make_quiz(seeded, make_user(seeded, f"player_{i}"), ids["league"], score=i)

    entries = board(client)

    assert len(entries) == 10
    assert entries[0]["score"] == 11  # the best is still first


def test_custom_limit(client, seeded, ids):
    for i in range(5):
        make_quiz(seeded, make_user(seeded, f"player_{i}"), ids["league"], score=i)

    assert len(board(client, limit=3)) == 3


@pytest.mark.parametrize("limit", [0, -1, 101])
def test_limit_out_of_range_is_rejected(client, limit):
    assert client.get("/leaderboard", params={"limit": limit}).status_code == 422


# --- Category filter ----------------------------------------------------------
@pytest.fixture
def mixed_quizzes(seeded, ids):
    """alex plays the whole league, sam plays Arsenal, jo plays Liverpool."""
    make_quiz(seeded, make_user(seeded, "alex"), ids["league"], 14)
    make_quiz(seeded, make_user(seeded, "sam"), ids["league"], 20, team_id=ids["arsenal"])
    make_quiz(seeded, make_user(seeded, "jo"), ids["league"], 9, team_id=ids["liverpool"])


def test_no_filter_includes_every_category(client, ids, mixed_quizzes):
    assert names(board(client)) == ["sam", "alex", "jo"]


def test_team_filter(client, ids, mixed_quizzes):
    assert names(board(client, team_id=ids["arsenal"])) == ["sam"]


def test_league_filter_shows_whole_league_quizzes_only(client, ids, mixed_quizzes):
    assert names(board(client, league_id=ids["league"])) == ["alex"]


def test_best_score_is_chosen_within_the_filtered_category(client, seeded, ids):
    alex = make_user(seeded, "alex")
    make_quiz(seeded, alex, ids["league"], 20, team_id=ids["arsenal"])  # best overall
    make_quiz(seeded, alex, ids["league"], 8)  # best whole-league

    assert board(client, league_id=ids["league"])[0]["score"] == 8
    assert board(client)[0]["score"] == 20


# --- End to end ---------------------------------------------------------------
def test_a_quiz_played_through_the_api_appears_on_the_leaderboard(client, seeded, ids, login_as, clock):
    headers = login_as("real_player")
    body = client.post("/quizzes", json={"league_id": ids["league"]}, headers=headers).json()
    quiz_id, question = body["quiz"]["id"], body["question"]

    for _ in range(10):
        right = seeded.get(Question, question["id"]).correct_option
        reply = client.post(
            f"/quizzes/{quiz_id}/answer",
            json={"question_id": question["id"], "chosen_option": right},
            headers=headers,
        ).json()
        question = reply["next_question"]
    clock.advance(200)  # time runs out...
    summary = client.get(f"/quizzes/{quiz_id}", headers=headers).json()  # ...and the results page looks

    entries = board(client)

    assert entries == [
        {
            "rank": 1,
            "username": "real_player",
            "score": 21,
            "highest_level": "hard",
            "finished_at": summary["finished_at"],
        }
    ]
