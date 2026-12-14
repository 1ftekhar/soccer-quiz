# ⚽ Soccer Quiz

A web app for testing your Premier League knowledge. Questions adapt to how well you're doing:
get three right in a row and they get harder; get one wrong and they get easier.

> 🚧 Work in progress: Version 1 is being built step by step.

## Tech stack

| Part      | Technology                                  |
|-----------|---------------------------------------------|
| Frontend  | React (Vite) + Tailwind CSS                 |
| Backend   | Python 3.15, FastAPI, SQLAlchemy, Alembic   |
| Database  | PostgreSQL 17 (in Docker)                   |
| Tests     | pytest                                      |

## Prerequisites

- [Python 3.15](https://www.python.org/downloads/)
- [Node.js LTS](https://nodejs.org/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

## Getting started

1. Create your local settings file, then set `JWT_SECRET_KEY` in it to a long random value:
   ```bash
   cp .env.example .env
   python3.15 -c "import secrets; print(secrets.token_hex(32))"
   ```
2. Start the database:
   ```bash
   docker compose up -d
   ```
3. Check that it's running and healthy:
   ```bash
   docker compose ps
   ```

### Backend (FastAPI)

4. Create a virtual environment and install the Python packages (first time only):
   ```bash
   cd backend
   python3.15 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   ```
5. Create the database tables (run again whenever new migrations are added):
   ```bash
   alembic upgrade head
   ```
6. Load the sample questions (safe to run more than once):
   ```bash
   python -m scripts.seed
   ```
7. Start the API:
   ```bash
   uvicorn app.main:app --reload
   ```
   - Health check: http://localhost:8000/health
   - Interactive API docs: http://localhost:8000/docs

### Running the tests

With the database running and the virtual environment active, from `backend/`:
```bash
pytest -v
```
Tests use a separate `soccer_quiz_test` database, so they never touch your development data.
Before the tests run, the test database is rebuilt with the real Alembic migrations, and each
test runs inside a transaction that is rolled back afterwards, so tests can't affect each other.

## Authentication

| Endpoint | What it does |
|---|---|
| `POST /auth/register` | `{"username", "password"}` → creates an account (`409` if the name is taken) |
| `POST /auth/login` | form fields `username`, `password` → `{"access_token", "token_type": "bearer"}` |
| `GET /auth/me` | returns the logged-in user (needs the token) |

**Passwords** are hashed with **Argon2** before storage. Argon2 is deliberately slow and
salted, so a stolen database doesn't reveal passwords, and identical passwords produce
different hashes.

**Tokens** are **JWTs** (JSON Web Tokens). A JWT has three parts, `header.payload.signature`:
- the payload says who the user is (`sub`) and when the token expires (`exp`, 60 minutes);
- the signature is made with a secret key only the server knows (`JWT_SECRET_KEY`).

The payload is readable by anyone (it's only base64-encoded, not encrypted), but it can't be
*changed* without breaking the signature. So the server can trust a token without looking
anything up: it just checks the signature and the expiry. The client sends it on every
request as `Authorization: Bearer <token>`.

**Where the frontend stores the token: a tradeoff.** This app keeps the token in the
browser's `localStorage`, which is simple and works well with a separate API. The downside is
that any JavaScript on the page can read `localStorage`, so if an attacker ever injected a
script (an XSS bug), they could steal the token. The more secure alternative is an
**HttpOnly cookie**, which JavaScript can't read at all; but cookies are sent automatically by
the browser, which brings in CSRF protection and cross-origin cookie settings. For a portfolio
project, `localStorage` plus React's built-in escaping of rendered text (which prevents most
XSS) and short-lived tokens is a reasonable balance.

To try it in the browser: open http://localhost:8000/docs, register with `POST /auth/register`,
then click **Authorize** and log in. `GET /auth/me` will now work.

**In the frontend,** [`AuthContext.jsx`](frontend/src/AuthContext.jsx) holds the logged-in
user and shares it with every page (React context). On page load it turns a saved token back
into a user by calling `/auth/me`. Pages that need a login are wrapped in
[`ProtectedRoute`](frontend/src/components/ProtectedRoute.jsx), which sends logged-out
visitors to `/login` and brings them back afterwards. If the server ever rejects the token
(expired or tampered with), `api.js` clears it and the app logs the user out.

## Categories

`GET /categories` (no login needed) lists every league with its teams, sorted by name.
A player picks either a whole league or one team as their quiz category.

```json
[{"id": 1, "name": "Premier League",
  "teams": [{"id": 1, "name": "Arsenal"}, {"id": 2, "name": "Liverpool"}, "..."]}]
```

The teams are loaded with `selectinload`, so the endpoint always runs exactly two queries,
however many leagues there are. A test guards against the "N+1 queries" problem.

## Quiz rules

The rules live in one file, [`backend/app/quiz_engine.py`](backend/app/quiz_engine.py), as
**pure functions** (no database or web code), so they're easy to read and fully unit-tested.

- Everyone starts on **easy**. A quiz is **10 questions**.
- **3 correct answers in a row** move you up a level: easy → medium → hard.
- A **wrong answer** moves you down a level (never below easy) and resets your streak.
- Points for a correct answer: **easy 1, medium 2, hard 3**. The maximum score is 21.
- If a category runs out of questions at your level, the next question comes from the
  nearest level (the easier one first, if two are equally near). You score that
  question's points.
- At the end you see your score, the level you finished on, and the **highest level** you reached.

## Playing a quiz (API)

All quiz endpoints need the login token.

| Endpoint | What it does |
|---|---|
| `POST /quizzes` | `{"league_id", "team_id"?}` → creates a quiz and returns it with the first question |
| `GET /quizzes/{id}/question` | the question currently on screen (safe after a page refresh) |
| `POST /quizzes/{id}/answer` | `{"question_id", "chosen_option": "A"–"D"}` → right or wrong, the correct option, points, new state, next question |
| `GET /quizzes/{id}` | the quiz's state and results, including how many answers were correct |

**The server is the referee.** The quiz state (level, streak, score, current question)
lives in the `quiz_sessions` table, not in the browser:
- questions are sent **without** the correct answer, which is revealed only after answering;
- the score is calculated only on the server, using the rules in `quiz_engine.py`;
- an answer must be for the **current** question (otherwise `409`), so questions can't be
  skipped, re-answered or answered twice by a double-click (the quiz row is locked while
  an answer is processed);
- the time taken is measured by the server, from when the question was sent;
- someone else's quiz returns `404`, so its existence isn't revealed.

Each answer is processed in **one database transaction**: the saved answer, the new state
and the next question are stored together, or not at all.

**In the frontend,** three pages make up a quiz:
- `/play` ([`PlayPage`](frontend/src/pages/PlayPage.jsx)) is the category picker: the
  whole league or one club.
- `/quiz/:id` ([`QuizPage`](frontend/src/pages/QuizPage.jsx)) shows one question at a time,
  then right or wrong, the points and any level change. It loads the current question from
  the server, so refreshing mid-quiz carries on where you were.
- `/quiz/:id/results` ([`ResultsPage`](frontend/src/pages/ResultsPage.jsx)) shows the score,
  correct answers and levels reached.

The browser never decides anything: it shows what the API returns.

## Leaderboard

`GET /leaderboard` (no login needed) lists each player's **best** finished quiz, highest
score first. On a tie, whoever reached the score first ranks higher.

| Query parameter | Effect |
|---|---|
| `limit` | how many players to show: 1–100, default 10 |
| `team_id` | only quizzes about that team |
| `league_id` | only whole-league quizzes in that league |

"Best per player" uses a SQL **window function**: `row_number() OVER (PARTITION BY user_id
ORDER BY score DESC, finished_at ASC)` numbers each player's quizzes from best to worst, and
only the rows numbered 1 are kept, so one player can't fill the whole board.

**In the frontend,** [`LeaderboardPage`](frontend/src/pages/LeaderboardPage.jsx) has a
category dropdown. The chosen filter is stored in the URL (`/leaderboard?team_id=2`), so a
filtered view can be shared and bookmarked, the Back button works, and the results page
links straight to the board for the category just played.

## Database schema

| Table           | What it stores |
|-----------------|----------------|
| `users`         | Accounts: username and password **hash** (never the password itself) |
| `leagues`       | Competitions (Premier League in v1) |
| `teams`         | Clubs, each belonging to a league |
| `questions`     | Question text, 4 options, correct option, team (empty = league-wide), current `difficulty` and original `seed_difficulty` |
| `quiz_sessions` | One quiz attempt: category, current level, streak, score, progress, status |
| `answers`       | Every answer given, with the question's difficulty and player's level **at that moment** and the time taken |

`answers` is designed for future automatic difficulty tuning: because it records the
difficulty at the time of answering, a question's difficulty can be changed later without
making older answers misleading.

### Changing the schema

1. Edit `backend/app/models.py`.
2. Generate a migration: `alembic revision --autogenerate -m "describe the change"`
3. **Read the generated file** in `backend/alembic/versions/` and fix anything wrong.
4. Apply it: `alembic upgrade head`

A test (`test_migrations_match_the_models`) fails if the models and migrations ever disagree.

### Frontend (React)

In a second terminal, with the backend running:
```bash
cd frontend
npm install        # first time only
npm run dev
```
Open http://localhost:5173.

The frontend calls the API through Vite's **dev proxy**: a request to `/api/leaderboard`
is forwarded to `http://localhost:8000/leaderboard`. The browser only talks to one origin,
so the backend needs no CORS settings in development. All API calls go through one helper,
[`frontend/src/api.js`](frontend/src/api.js), which adds the login token and turns errors
into readable messages.

## Project structure

```
.
├── docker-compose.yml   # PostgreSQL for local development
├── db/init/             # SQL run once when the database is first created
├── .env.example         # template for local settings (copy to .env)
├── backend/
│   ├── requirements.txt # pinned Python packages
│   ├── pytest.ini       # pytest settings
│   ├── alembic.ini      # Alembic (migrations) settings
│   ├── alembic/versions/ # migration files: each one is a versioned schema change
│   ├── app/
│   │   ├── main.py      # creates the FastAPI app and its endpoints
│   │   ├── config.py    # reads settings from .env / environment variables
│   │   ├── database.py  # database connection and per-request sessions
│   │   ├── models.py    # the database tables, as Python classes
│   │   ├── schemas.py   # shapes of the JSON the API accepts and returns
│   │   ├── security.py  # password hashing and JWT tokens
│   │   ├── deps.py      # shared dependencies (DB session, current user)
│   │   ├── quiz_engine.py # the quiz rules: levels, streaks, points (pure functions)
│   │   └── routers/
│   │       ├── auth.py  # /auth/register, /auth/login, /auth/me
│   │       ├── categories.py # /categories
│   │       ├── quizzes.py   # /quizzes: start, question, answer, summary
│   │       └── leaderboard.py # /leaderboard
│   ├── scripts/
│   │   ├── seed.py      # loads the sample questions (safe to re-run)
│   │   └── seed_data.py # the 50 sample questions
│   └── tests/
│       ├── conftest.py  # shared test setup (test database, test client)
│       ├── test_health.py
│       ├── test_models.py
│       ├── test_seed.py
│       ├── test_security.py
│       ├── test_auth.py
│       ├── test_categories.py
│       ├── test_quiz_engine.py
│       ├── test_quizzes.py
│       └── test_leaderboard.py
├── frontend/
│   ├── package.json     # JavaScript packages and npm scripts
│   ├── vite.config.js   # Vite settings, including the /api proxy
│   ├── index.html       # the single HTML page React renders into
│   └── src/
│       ├── main.jsx     # entry point: starts React and the router
│       ├── App.jsx      # layout and routes (which URL shows which page)
│       ├── api.js       # helper for every backend call
│       ├── AuthContext.jsx # who is logged in, shared with every page
│       ├── index.css    # Tailwind and the app's colours
│       ├── components/  # reusable pieces (NavBar, AuthForm, ProtectedRoute,
│       │                #   QuizStatus, QuestionCard, AnswerFeedback, LevelBadge)
│       └── pages/       # one file per page
└── README.md
```
