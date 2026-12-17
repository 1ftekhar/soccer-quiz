"""Tests for GET /me/summary (the numbers on the Play home page)."""

from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select

from app.models import Answer, League, Question, QuizSession, Team, User
from app.routers.me import RECENT_GAMES, result_of

START = datetime(2026, 1, 1, 12, 0, tzinfo=UTC)


# --- Helpers ------------------------------------------------------------------
@pytest.fixture
def ids(seeded):
    return {
        "league": seeded.scalar(select(League.id).where(League.name == "Premier League")),
        "arsenal": seeded.scalar(select(Team.id).where(Team.name == "Arsenal")),
        "questions": list(seeded.scalars(select(Question.id).order_by(Question.id).limit(50))),
    }


def user_named(db, username):
    return db.scalar(select(User).where(User.username == username))


def play(db, user, ids, answers, score, minutes=0, team_id=None, status="finished", mode="timed"):
    """Inserts a quiz with the given answers (True = right), in that order."""
    finished = status == "finished"
    quiz = QuizSession(
        user_id=user.id,
        league_id=ids["league"],
        team_id=team_id,
        score=score,
        status=status,
        mode=mode,
        deadline_at=START + timedelta(seconds=90) if mode == "timed" else None,
        questions_answered=len(answers),
        finished_at=START + timedelta(minutes=minutes) if finished else None,
    )
    db.add(quiz)
    db.flush()
    for n, is_correct in enumerate(answers):
        db.add(Answer(
            user_id=user.id,
            question_id=ids["questions"][n],
            quiz_session_id=quiz.id,
            chosen_option="A",
            is_correct=is_correct,
            question_difficulty_at_time="easy",
            player_level_at_time="easy",
            time_taken_ms=1000,
            answered_at=START + timedelta(minutes=minutes, seconds=n),
        ))
    db.flush()
    return quiz


def summary(client, headers):
    response = client.get("/me/summary", headers=headers)
    assert response.status_code == 200
    return response.json()


# --- Tests --------------------------------------------------------------------
def test_needs_login(client):
    assert client.get("/me/summary").status_code == 401


def test_new_player_has_empty_summary(client, auth_headers, seeded):
    assert summary(client, auth_headers) == {
        "games": 0, "best_score": None, "accuracy": None,
        "best_streak": 0, "overall_rank": None, "recent": [],
    }


def test_stats_add_up_across_games(client, login_as, seeded, ids):
    headers = login_as("sam")
    sam = user_named(seeded, "sam")
    play(seeded, sam, ids, [True, True, False, True], score=4, minutes=1)
    play(seeded, sam, ids, [True, True, True, False, False, True], score=7, minutes=2)

    data = summary(client, headers)
    assert data["games"] == 2
    assert data["best_score"] == 7
    assert data["accuracy"] == 70  # 7 right out of 10
    assert data["best_streak"] == 3  # the longest run inside one game


def test_streak_does_not_join_two_games(client, login_as, seeded, ids):
    """Two right answers at the end of one game and two at the start of the next are not a streak of 4."""
    headers = login_as("sam")
    sam = user_named(seeded, "sam")
    play(seeded, sam, ids, [False, True, True], score=2, minutes=1)
    play(seeded, sam, ids, [True, True, False], score=2, minutes=2)
    assert summary(client, headers)["best_streak"] == 2


def test_only_finished_timed_games_count(client, login_as, seeded, ids):
    headers = login_as("sam")
    sam = user_named(seeded, "sam")
    play(seeded, sam, ids, [True], score=1, minutes=1)
    play(seeded, sam, ids, [True, True], score=30, status="in_progress")
    play(seeded, sam, ids, [True, True], score=40, minutes=2, mode="classic")

    data = summary(client, headers)
    assert data["games"] == 1
    assert data["best_score"] == 1


def test_other_players_games_are_not_included(client, login_as, seeded, ids):
    headers = login_as("sam")
    login_as("alex")
    play(seeded, user_named(seeded, "alex"), ids, [True, True], score=9)
    assert summary(client, headers)["games"] == 0


def test_rank_matches_the_overall_leaderboard(client, login_as, seeded, ids):
    headers = login_as("sam")
    login_as("alex")
    play(seeded, user_named(seeded, "alex"), ids, [True], score=20, minutes=1)
    play(seeded, user_named(seeded, "sam"), ids, [True], score=12, minutes=2)

    board = client.get("/leaderboard").json()
    sam_on_board = next(entry for entry in board if entry["username"] == "sam")
    assert summary(client, headers)["overall_rank"] == sam_on_board["rank"] == 2


def test_recent_games_newest_first_and_capped(client, login_as, seeded, ids):
    headers = login_as("sam")
    sam = user_named(seeded, "sam")
    for minute in range(RECENT_GAMES + 2):
        play(seeded, sam, ids, [True], score=minute, minutes=minute)

    recent = summary(client, headers)["recent"]
    assert len(recent) == RECENT_GAMES
    assert [game["score"] for game in recent] == [5, 4, 3, 2]


def test_recent_game_shows_the_club_or_the_league(client, login_as, seeded, ids):
    headers = login_as("sam")
    sam = user_named(seeded, "sam")
    play(seeded, sam, ids, [True], score=1, minutes=1)  # whole league
    play(seeded, sam, ids, [True], score=1, minutes=2, team_id=ids["arsenal"])

    club, league = summary(client, headers)["recent"]
    assert (club["code"], club["name"], club["colour"]) == ("ARS", "Arsenal", "#AE4245")
    assert (league["code"], league["name"]) == ("ENG", "Premier League")


def test_recent_game_counts_and_result(client, login_as, seeded, ids):
    headers = login_as("sam")
    play(seeded, user_named(seeded, "sam"), ids, [True, False, True, True], score=5)
    game = summary(client, headers)["recent"][0]
    assert (game["correct"], game["wrong"], game["result"]) == (3, 1, "W")


@pytest.mark.parametrize(("correct", "wrong", "expected"), [(5, 2, "W"), (2, 5, "L"), (3, 3, "D"), (0, 0, "D")])
def test_result_compares_right_and_wrong(correct, wrong, expected):
    assert result_of(correct, wrong) == expected
