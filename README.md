# ⏱️ Extra Time

*Earn every second.*

[![Tests](https://github.com/1ftekhar/soccer-quiz/actions/workflows/tests.yml/badge.svg)](https://github.com/1ftekhar/soccer-quiz/actions/workflows/tests.yml)

A full-stack football quiz across Europe's top five leagues. You have 90 seconds: every right
answer earns an extra second, every wrong one costs a second, and the questions adapt to how
well you're doing (three right in a row and they get harder; one wrong and they get easier).

(The repository is still called `soccer-quiz`, its working title.)

**▶ Live demo: https://soccer-quiz-dzp9.onrender.com**

> It runs on a free server that sleeps when nobody is using it, so the first visit may take
> about a minute to load (the app shows a "Warming up the stadium" screen meanwhile). After
> that it's quick.

**Features**
- A **start screen** with just three choices: Log in, Sign up and Play as guest (guest play
  is coming next). Choosing one shrinks the pitch to the top and slides the form up from the
  bottom
- Sign up and log in (Argon2-hashed passwords, JWT tokens)
- Pick **Leagues or Teams**: a whole league (Premier League, La Liga, Bundesliga, Serie A,
  Ligue 1) or one of 18 clubs
- **1,380 questions**, 60 per league and per club (24 easy, 21 medium, 15 hard), each one
  fact-checked against Wikipedia. They're aimed at fans who started watching around 2010:
  at least 48 in each category are about 2009–2025, and older history only when it's famous
- **Answers are shuffled in every game**, so the right answer isn't always in the same place.
  They appear as four cards, two per row, each with its shirt number on a slanted tab
- A **league quiz covers the whole league:** it uses league-wide questions only, not the
  questions written for the clubs that have their own category
- **Adaptive difficulty** across easy, medium and hard, with points to match
- **Timed quizzes:** 90 seconds to answer as many as you can; a right answer adds a second,
  a wrong one takes a second away. A right answer scores a **GOAL!**, a wrong one gets a
  **yellow card**, and the next question follows automatically
- A **Play home page** after log-in: your stats on a scoreboard (games, best score, % right,
  best streak) and overall rank, three big choices (**League quiz**, **Team quiz** and
  **Quick play**, which starts a random league or club), and your last four games as score bugs
- A **full-time** results screen: a scoreboard (right answers against wrong ones) and a
  match report with possession, points, top level, cards and best streak
- A leaderboard (the **Table**) of each player's best score per category, with the
  **highest level** they reached (easy, medium or hard): the **top 3 as shirts** on the
  pitch, filters by league and club, and **your own position pinned** even when you're
  outside the top 20
- **A matchday look:** every screen has a striped pitch header with a TV-style score bug,
  and the **Extra Time logo** is a score bug too: EXTRA and TIME on slanted bars, with a big
  spinning ball inside a clock ring where they meet
- **Match sounds:** a kick-off whistle, a crowd roar for a goal, a buzz for a yellow card,
  ticks for the last five seconds and the final whistle, with a mute button. They work on
  iPhone too, and follow the phone's silent switch
- **Animated everywhere:** every tap gives feedback, pages slide in and numbers count up.
  All of it switches off for players who turn on "Reduce motion"
- Built mobile-first, with a dark scoreboard-style tab bar (Play, Table, Rules, You) within thumb reach
- Every answer is logged, so question difficulty can be recalibrated automatically later

## Screenshots

<p align="center">
  <img src="docs/screenshots/01-login.png" width="180" alt="The Extra Time start screen">
  <img src="docs/screenshots/02-play.png" width="180" alt="Picking a team to play">
  <img src="docs/screenshots/03-quiz.png" width="180" alt="A question answered correctly: GOAL! in the answer and +1s in the score bug">
  <img src="docs/screenshots/04-results.png" width="180" alt="Full time: a 6–1 scoreboard and the match report">
  <img src="docs/screenshots/05-leaderboard.png" width="180" alt="Leaderboard: the top 3 as shirts, league tabs, club tags and your own row">
</p>

## Tech stack

| Part      | Technology                                       |
|-----------|--------------------------------------------------|
| Frontend  | React 19 (Vite), React Router, Tailwind CSS 4, Motion (animations), one self-hosted font (Oswald) |
| Backend   | Python 3.15, FastAPI, SQLAlchemy 2.0, Alembic    |
| Database  | PostgreSQL 17 (in Docker)                        |
| Auth      | Argon2 (pwdlib), JWT (PyJWT)                     |
| Tests     | pytest: 250 tests against a real PostgreSQL test database |
| CI / CD   | GitHub Actions (tests + Docker image check), auto-deploy to Render |
| Hosting   | Render: one Docker web service + managed PostgreSQL |

## Architecture

```mermaid
flowchart LR
    Browser["React app<br/>(Vite dev server :5173)"] -- "/api/* (proxied)" --> API["FastAPI<br/>(uvicorn :8000)"]
    API -- "SQLAlchemy" --> DB[("PostgreSQL 17<br/>(Docker :5432)")]
    API -.-> Engine["quiz_engine.py<br/>pure rule functions"]
```

- **The React app** only displays things. It never decides whether an answer is right or
  what the score is.
- **The FastAPI backend** owns all the rules and all the state. The quiz rules sit in one
  file of pure functions ([`quiz_engine.py`](backend/app/quiz_engine.py)), separate from the
  web and database code.
- **PostgreSQL** runs in Docker. The schema is managed with Alembic migrations.

This diagram is the **development** setup. In production there's no Vite: React is built
into plain files and the same FastAPI server serves both them and the API. See
[Deployment](#deployment).

## Getting started

### Prerequisites
- [Python 3.15](https://www.python.org/downloads/)
- [Node.js LTS](https://nodejs.org/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

### 1. Settings and database
From the project root:
```bash
cp .env.example .env
python3.15 -c "import secrets; print(secrets.token_hex(32))"   # paste this into JWT_SECRET_KEY in .env
docker compose up -d
docker compose ps    # wait until the database shows "healthy"
```

### 2. Backend
In a terminal:
```bash
cd backend
python3.15 -m venv .venv              # first time only
source .venv/bin/activate
pip install -r requirements-dev.txt   # first time only (the app's packages plus test tools)
alembic upgrade head                  # create or update the tables
python -m scripts.seed                # load the leagues, clubs and questions (safe to re-run)
uvicorn app.main:app --reload
```
- Health check: http://localhost:8000/health
- Interactive API docs: http://localhost:8000/docs

### 3. Frontend
In a second terminal:
```bash
cd frontend
npm install        # first time only
npm run dev
```
Open **http://localhost:5173**, sign up, and play.

The frontend calls the API through Vite's **dev proxy**: a request to `/api/leaderboard` is
forwarded to `http://localhost:8000/leaderboard`. The browser talks to only one origin, so the
backend needs no CORS settings in development.

### 4. Tests
With the database running and the virtual environment active, from `backend/`:
```bash
pytest
```

## How it works

### Quiz rules
- A quiz is **90 seconds** on a clock. Answer as many questions as you can.
- A **right answer adds 1 second**; a **wrong answer takes 1 second away**.
- Everyone starts on **easy**.
- **3 correct answers in a row** move you up a level: easy → medium → hard.
- A **wrong answer** moves you down a level (never below easy) and resets your streak.
- Points for a correct answer: **easy 1, medium 2, hard 3**.
- If a category runs out of questions at your level, the next one comes from the nearest
  level (the easier one first, if two are equally near), and scores that question's points.
- The quiz ends when the clock reaches zero, or early if you answer every question in the
  category.
- At the end you see your score, the number correct, and the **highest level** you reached.

(Version 1 had 10-question quizzes. Those games are kept in the database, marked
`mode = 'classic'`, but the leaderboard only ranks timed games: the two kinds of score
can't be compared.)

### The quiz flow
```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    participant D as Database
    B->>A: POST /quizzes {league_id, team_id?}
    A->>D: create quiz_session (level easy, deadline = now + 90 s), pick a question
    A-->>B: quiz (time_left_ms) + first question (no answer included)
    loop until the clock runs out
        B->>A: POST /quizzes/{id}/answer {question_id, chosen_option}
        A->>D: lock the quiz row, check the deadline, save the answer,<br/>apply the rules, move the deadline ±1 s, pick the next question
        A-->>B: right/wrong, correct option, points, level change, ±1 s, next question
    end
    B->>A: GET /quizzes/{id}
    A-->>B: final score, correct answers, highest level
```

**The server is the referee.** The quiz state (level, streak, score, current question) lives
in the `quiz_sessions` table, not in the browser:
- questions are sent **without** the correct answer, which is revealed only after answering;
- the score is calculated only on the server;
- an answer must be for the **current** question (otherwise `409`), so a question can't be
  skipped or re-answered, and a double-click can't answer it twice (the quiz row is locked
  with `SELECT … FOR UPDATE` while an answer is processed);
- **the server owns the clock.** It stores the quiz's deadline and refuses answers that
  arrive too late (`409 Time is up`), so pausing JavaScript in the browser stops nothing.
  The browser only *displays* a countdown, from the `time_left_ms` in each reply. Answers
  arriving up to 1 second late (network delay) still count, but end the quiz. A quiz
  abandoned mid-game is closed at its deadline the next time it's looked at;
- the time taken is measured by the server, from when the question was sent;
- someone else's quiz returns `404`, so its existence isn't revealed.

Each answer is processed in **one database transaction**: the saved answer, the new state
and the next question are stored together, or not at all. Because the server remembers
where you are, **refreshing the page mid-quiz carries on where you left off**
(`GET /quizzes/{id}/question`).

### The questions
Each league has one data file in [`backend/scripts/seed_data/`](backend/scripts/seed_data/),
with its clubs (name, short code and badge colour) and its questions. The seed script checks
every file before writing anything, then makes the database match the files, so it's safe to
run on every deploy:
- a new question is added;
- a question whose level, options or answer changed in its file is updated;
- a question removed from its file is **retired** (`is_active = false`), not deleted, so the
  answers players already gave to it stay in the history.

The rules for writing questions are at the top of
[`seed_data/__init__.py`](backend/scripts/seed_data/__init__.py). The main ones:
- **Only facts that won't go out of date:** history, past finals, past seasons. Never current
  squads or managers, and no "most ever" records that an active player could still break.
- **Every wrong option must be clearly wrong,** yet believable.
- **Every answer is checked against Wikipedia before it's added.** Drafts were dropped or
  reworded when sources disagreed (for example, two pages giving different founding years),
  or when a wrong option could also be argued correct.

**A league quiz uses only league-wide questions** (`team_id` is empty). Otherwise most of a
"Premier League" quiz would really be about the seven clubs that have their own category,
not the whole league. A test plays a league quiz and checks it never gets a club question.

Tests check every file: four distinct options, the answer among them, unique texts across all
leagues, and a mix of difficulties for each club.

### Design and animation
- **The look, "matchday":** deep teal and terracotta on cream. Every screen starts with a
  striped pitch header ([`PitchHeader`](frontend/src/components/PitchHeader.jsx): one CSS
  gradient for the mown stripes, a small SVG for the pitch lines) carrying a TV-style score
  bug ([`ScoreBug`](frontend/src/components/ScoreBug.jsx): angled segments cut with CSS
  `clip-path`). The whole app uses **one font, Oswald**, a condensed typeface that
  suits scoreboards and kit lettering. Scores and headings use its bold weight. One font keeps
  the look consistent and means only one font file to download. The colours are defined once, as Tailwind theme variables in
  [`index.css`](frontend/src/index.css). Clubs and leagues are shown as small two-colour
  code tags (ARS, ENG…) in colours chosen for this app: no real crests or league logos. Every
  club colour is a **muted** version of the real one (less saturated, with white as the app's
  cream), so club colours fit the flat theme instead of shouting over it. League colours and
  flags are only **softened** slightly, so the flags still read at a glance.
- **Reusable pieces** live in [`components/ui.jsx`](frontend/src/components/ui.jsx): the
  pill-shaped `Button` (with a springy press and a ripple), `TextField` (with a show-password
  eye), `SegmentedToggle` (a highlight that slides) and `BottomSheet`.
- **Two animation tools, each where it fits:**
  - **CSS** for small, instant effects: button presses, ripples, the shake on a wrong answer,
    the logo's sweeping clock ring.
  - **[Motion](https://motion.dev)** for anything CSS can't do well: animating something
    **as it leaves** the screen (`AnimatePresence`), highlights that glide between items
    (`layoutId`), lists that appear one row at a time (`staggerChildren`), and numbers that
    count up.
- **Flights between pages** ([`Flight.jsx`](frontend/src/components/Flight.jsx)): the move
  happens first, then the page changes. After logging in or signing up, the logo's ball rolls onto the centre spot and is kicked
  into the top-right corner, and the ball reveal opens the Play home. Tapping League quiz flies its icon into the empty
  top-right corner while the cards drift away, and the picker opens with that icon as its
  corner badge. Quick play's ball, or a picked league's flag or club's tag, curls into a **flat
  ball drawn like the logo's** (an SVG made in `ballColours`), in that category's colours, and is kicked in a spinning arc into the corner, where it becomes the quiz's
  ball logo. That ball, in the club's or league's colours, stays in the corner for the whole quiz. Then the **ball reveal**: a circle grows out of that corner ball until it covers
  the screen, the page changes underneath, and the cover fades away, so the swap itself is
  never seen. Play again and "See the leaderboard" use the same reveal, and on the Table your
  own place glows coral twice. Your points fly into the coral Points tile at full time. Motion's `layoutId` can't do this here, because the next page loads its
  data first and its element appears a moment later. So a copy of the tapped element flies
  over the current page (`launch`, with `via` for the corner), the app navigates when it
  arrives, and the new page marks where it lands (`useLandingRef`). The flight re-measures
  its target every frame (`requestAnimationFrame`), so it still lands right if the target
  is moving. Lists and cards also slide in from the left one after another, using the same
  shared variant ([`motion.js`](frontend/src/motion.js)) on every page, and the category list
  is kept between pages, so the pickers show it straight away.
- **Sound** ([`sound.js`](frontend/src/sound.js)) is generated with the **Web Audio API**:
  oscillators for the whistles and chimes, filtered random noise for the crowd. There are no
  audio files to download or license. Phones only allow sound after a tap, so the first tap
  anywhere "unlocks" it. On an iPhone, Web Audio follows the silent switch, so the game is
  quiet in silent mode, like other apps. The mute choice is saved on the device. There's no
  vibration: no iPhone browser supports the Vibration API.
- **Reduced motion is respected.** If a device has "Reduce motion" turned on, Motion skips its
  animations (`MotionConfig reducedMotion="user"`) and a CSS media query does the same for the
  CSS ones: everything still works, it just changes instantly.

### Authentication
**Passwords** are hashed with **Argon2** before they're stored. Argon2 is deliberately slow
and salted, so a stolen database doesn't reveal passwords, and identical passwords get
different hashes. Logging in as an unknown user still runs a hash check, so response times
don't reveal which usernames exist.

**Tokens** are **JWTs** (JSON Web Tokens), in three parts: `header.payload.signature`.
- The payload says who the user is (`sub`) and when the token expires (`exp`, 60 minutes).
- The signature is made with a secret key that only the server knows (`JWT_SECRET_KEY`).

The payload is readable by anyone (it's base64-encoded, not encrypted), but it can't be
*changed* without breaking the signature. So the server can trust a token without a database
lookup: it checks the signature and the expiry. The client sends the token on every request
as `Authorization: Bearer <token>`.

In the frontend, [`AuthContext.jsx`](frontend/src/AuthContext.jsx) shares the logged-in user
with every page. Pages that need a login are wrapped in
[`ProtectedRoute`](frontend/src/components/ProtectedRoute.jsx), which sends logged-out
visitors to `/login` and brings them back afterwards. If the server ever rejects a token
(expired or tampered with), [`api.js`](frontend/src/api.js) clears it and logs the user out.

### Leaderboard
The leaderboard shows each player's **best** finished quiz, so one player can't fill the
board. This uses a SQL **window function**:

```sql
row_number() OVER (PARTITION BY user_id ORDER BY score DESC, finished_at ASC)
```

This numbers each player's quizzes from best to worst; only the rows numbered 1 are kept. On
a tie, whoever reached the score first ranks higher. A second `row_number()` over those best
scores gives each player a **rank**, and both `/leaderboard` and `/leaderboard/me` read from
that same query, so the list and "your position" can never disagree.

Each entry also says **where the score was won**: the club for a team quiz, otherwise the
league. The query `LEFT JOIN`s the team (a league quiz has none) and uses `COALESCE` to pick
the club's code and colours, falling back to the league's. On the "All" view every row shows
this under the player's name (Bayern Munich, Premier League…), with a thin stripe in its
colours down the row's left edge; on a league or club view the name is left out, since every
row would say the same. The top three's shirts are in those colours too, with the code on a
gold, silver or bronze ribbon, and the level is shown as three small bars.

In the frontend the top three stand on the pitch as shirts with their place on the back, and
the filter is a tab per league (ALL, ENG, ESP…) plus that league's clubs as code tags. The
choice is stored in the URL (`/leaderboard?team_id=2`), so
filtered views can be shared, bookmarked and reached with the Back button. Your own row is
pinned to the bottom of the screen, and hides itself (using an `IntersectionObserver`) when
your real row is already visible.

### Play home page
`GET /me/summary` returns everything the Play home page shows in one request: games played,
best score, accuracy, best streak, overall rank and the last four games. It counts the same
games as the leaderboard (finished, timed) and gets the rank from the **same ranking query**,
so the two pages always agree. A quiz has no opponent, so each recent game's W, D or L
compares right answers with wrong ones. The best streak is the longest run **inside one
game**: two right answers at the end of one game and two at the start of the next don't make
a streak of four (there's a test for exactly that).

## API reference

🔒 = needs `Authorization: Bearer <token>`. The full interactive docs are at `/docs`.

| Method | Path | Description |
|---|---|---|
| GET | `/health` | The API and the database are up (`503` if the database is down) |
| POST | `/auth/register` | `{"username", "password"}` → create an account (`409` if the name is taken) |
| POST | `/auth/login` | form fields `username`, `password` → `{"access_token", "token_type"}` |
| GET | `/auth/me` 🔒 | The logged-in user |
| GET | `/categories` | Leagues (in order) with their teams, badge details, question counts and whether each is `playable` |
| POST | `/quizzes` 🔒 | `{"league_id", "team_id"?}` → a new quiz plus its first question |
| GET | `/quizzes/{id}/question` 🔒 | The current question (for a page refresh) |
| POST | `/quizzes/{id}/answer` 🔒 | `{"question_id", "chosen_option": "A"–"D"}` → result, new state, next question |
| GET | `/quizzes/{id}` 🔒 | The quiz's state and results, including the number correct and the best streak |
| GET | `/leaderboard` | `?limit=` (1–100, default 10), `?league_id=` (whole-league quizzes), `?team_id=` |
| GET | `/me/summary` 🔒 | Your stats, overall rank and last four games, for the Play home page |
| GET | `/leaderboard/me` 🔒 | Your own rank and best score (same filters), even outside the top 10; `null` if you haven't played that category |

## Database schema

| Table           | What it stores |
|-----------------|----------------|
| `users`         | Accounts: username and password **hash** (never the password itself) |
| `leagues`       | Competitions: name, country, and position in lists |
| `teams`         | Clubs, each belonging to a league, with a short code and colour for their badge |
| `questions`     | Question text, 4 options, the correct option, team (empty = league-wide), current `difficulty`, original `seed_difficulty`, `is_active` |
| `quiz_sessions` | One quiz attempt: category, mode (`timed`, or `classic` for version 1 games), deadline, current and highest level, streak, score, questions answered, current question, status |
| `answers`       | Every answer: chosen option, right or wrong, the question's difficulty and the player's level **at that moment**, and the time taken |

Rules are enforced by the database itself as well as by the code: CHECK constraints
(for example, difficulty must be easy, medium or hard, and the score can't be negative),
foreign keys, and a unique constraint so a quiz can't record the same question twice.

**Built for difficulty recalibration.** `answers` records the difficulty *at the time of
answering*, and `questions` keeps the original `seed_difficulty`. So a question's difficulty
can be changed later without making older answers misleading, and without losing where it
started. See [Future work](#future-work).

### Changing the schema
1. Edit [`backend/app/models.py`](backend/app/models.py).
2. Generate a migration: `alembic revision --autogenerate -m "describe the change"`
3. **Read the generated file** in `backend/alembic/versions/` and fix anything wrong.
4. Apply it: `alembic upgrade head`

A test (`test_migrations_match_the_models`) fails if the models and migrations ever disagree.

## Testing

250 tests, run against a real PostgreSQL database (`soccer_quiz_test`), not a mock or SQLite:
- **The test database is built with the real Alembic migrations,** so the migrations are
  tested too.
- **Each test runs inside a transaction that's rolled back afterwards,** so tests are fast
  and can't affect each other.
- **Coverage:**
  - the quiz rules as pure unit tests, including a scripted walkthrough and the clock's edge
    cases (a wrong answer with half a second left, an answer in the grace period);
  - the 90-second clock through the API, using a **fake clock** that tests move forward
    instantly (`clock.advance(91)`), swapped in the same way as the test database;
  - every endpoint, including the error cases;
  - cheating attempts: answering the wrong question, answering after the quiz is finished,
    and reading another user's quiz;
  - a query-count test that catches N+1 queries;
  - every league file's data: well-formed questions, unique texts, club badges, and no
    half-finished batches (a club has no questions yet, or at least 10 across all three levels);
  - the production server: page reloads, 404s for missing files, and blocking
    path-traversal attempts (e.g. `/%2e%2e/.env`);
  - the settings as the hosting platform provides them.

**Continuous integration:** [`.github/workflows/tests.yml`](.github/workflows/tests.yml)
runs two jobs on GitHub Actions for every push and pull request:
- **`backend-tests`** starts a fresh PostgreSQL 17, installs Python 3.15 and the pinned
  requirements, creates the test database with the same SQL file Docker uses locally, and
  runs `pytest`.
- **`docker-image`** builds the production image, starts it against a fresh database the
  way Render does, and checks it becomes healthy and serves the React app.

## Deployment

The app is live at **https://soccer-quiz-dzp9.onrender.com**, on [Render](https://render.com)'s
free plan.

```mermaid
flowchart LR
    Push["git push"] --> CI["GitHub Actions<br/>tests + Docker check"]
    CI -- "all green" --> Render["Render builds<br/>the Docker image"]
    Render --> Web["Web service<br/>FastAPI: /api + React"]
    Web --> PG[("Render PostgreSQL<br/>private network only")]
```

**One server in production.** [`backend/app/server.py`](backend/app/server.py) mounts the
existing API under `/api` and serves the built React files. Any other path gets
`index.html`, so React Router can show the page and reloads work; a missing *file* (like
`/logo.png`) is a real 404. The page and the API share one address, so no CORS settings are
needed, as in development.

**The Docker image** ([`Dockerfile`](Dockerfile)) is a multi-stage build: Node builds React,
then a clean `python:3.15-slim` image gets only the built files and the runtime
requirements (no Node, no test tools). It runs as a non-root user. When the container
starts, [`backend/start.sh`](backend/start.sh) runs `alembic upgrade head`, then the seed,
then uvicorn. Each step is safe to repeat, which matters because it runs on every deploy.

**Infrastructure as code.** [`render.yaml`](render.yaml) is a Render Blueprint describing
the database and the web service:
- `DATABASE_URL` is wired from the database. Render gives a `postgresql://` URL, which
  `config.py` converts for the psycopg driver.
- `JWT_SECRET_KEY` is **generated by Render**, so it never exists in git or on a laptop.
- The database accepts **no connections from the internet**, only from the web service.
- Render waits for `/api/health` before switching traffic, so a broken deploy never
  replaces a working one.

**Deploying is `git push`.** Render deploys a commit automatically, but only after both CI
jobs pass (`autoDeployTrigger: checksPass`).

**Run the production image locally** (against your dev database):
```bash
docker build -t soccer-quiz .
docker run --rm -p 8002:8000 -e DATABASE_URL=postgresql://soccer:soccer_dev_password@host.docker.internal:5432/soccer_quiz -e JWT_SECRET_KEY=$(openssl rand -hex 32) soccer-quiz
```
Then open http://localhost:8002.

**Free-plan limits.** The free web service sleeps after a period with no visitors, and the
next visit waits while it starts up again. Render's free PostgreSQL has a limited lifetime
(see the dashboard for its expiry date). If it expires, create a new database from the
Blueprint and redeploy: the start script rebuilds the tables and reloads the questions
automatically. Player accounts and scores would be lost; a paid database keeps them.

**The "Warming up the stadium" screen.** So a sleeping server doesn't look like a broken
site, the app opens by calling `/health` to start waking it. Any request that takes longer
than 3 seconds counts as slow, and while one is slow a full-screen pitch says *"Warming up
the stadium…"* with a ball rolling along the touchline. It fades away as soon as the reply
arrives. The tracking lives in [`api.js`](frontend/src/api.js), next to every request, and
the screen in [`WakingUp.jsx`](frontend/src/components/WakingUp.jsx).

## Design decisions

| Decision | Why | Tradeoff |
|---|---|---|
| **Quiz state on the server** | The client can't fake a score, skip questions or see answers early | More API calls and more DB writes than a client-side quiz |
| **Quiz rules as pure functions** | Easy to read and unit-test without a database | The DB code must translate to and from `QuizState` |
| **Store a deadline, not a "seconds left" counter** | Nothing has to tick: time left is just `deadline − now`, and ±1 second moves the deadline. Tests pass in a fake "now" | The browser's countdown is only a display, re-synced from `time_left_ms` in each reply |
| **The server refuses late answers, with a 1-second grace** | Pausing the browser's JavaScript can't buy extra time | A late answer in the grace period ends the quiz, so the grace can't be used to keep playing |
| **JWT in `localStorage`** | Simple; works with a separate API and with Swagger's Authorize button | Any script on the page can read it, so an XSS bug could steal it. An **HttpOnly cookie** is safer from XSS but brings CSRF protection and cookie configuration. Mitigated here by React escaping rendered text, and by 60-minute tokens |
| **Strings plus CHECK constraints, not Postgres ENUMs** | Easy to change with Alembic later | Allowed values are listed in both the model and the database |
| **Row lock (`SELECT … FOR UPDATE`) when answering** | Two simultaneous requests can't both answer the same question | A tiny wait for the second request |
| **Real Postgres in tests** | Tests run the same SQL as production (window functions, locks) | Tests need Docker running |
| **Vite proxy in development, one server in production** | The page and the API always share one origin, so there are no CORS rules to get wrong | The API and the website can't be scaled or deployed separately |
| **Docker image, multi-stage** | The same image runs on a laptop, in CI and on Render; no Node or test tools in production | A slower first build, and one more tool to learn |
| **Migrations and seed run at container start** | A deploy can never run new code against an old schema; no manual steps | Fine for one instance; with many instances, migrations would move to a separate release step |
| **Infrastructure as code (`render.yaml`)** | The setup is reviewed, versioned and reproducible; the secret is generated by the platform | Tied to Render's Blueprint format |
| **Deploy only after CI passes** | Failing tests or a broken image can never reach the live site | A deploy waits a few minutes for CI |
| **CSS for small effects, Motion for the rest** | CSS is free and instant for presses and shakes; Motion handles exit animations and shared-element moves that CSS can't | One more dependency for the browser to download |
| **Respect "Reduce motion"** | Animation can cause discomfort for some people; the setting is an accessibility need, not a preference | Every animation has to be checked twice, with the setting on and off |
| **View and filter state in the URL** | Back, refresh and shared links all show the same view | The URL and the screen must be kept in step (small helper functions do it) |
| **Feedback inside the answer, not over the screen** | GOAL! sits in the answer you picked and the score bug flashes +1s, so your eyes stay on the question and the next one follows automatically | Less room for a big celebration; the right answer after a miss is shown only briefly before moving on |
| **Best streak worked out from the answers, not stored** | The answers table already records every right and wrong answer in order; a pure function (`longest_streak`) counts the run, with no new column or migration | Loads a quiz's answers to count them (at most a few dozen, so cheap) |
| **Self-hosted fonts** | No request to a third-party font service, so no tracking and no extra connection | The font files are part of the app's own download |
| **Answers shuffled per quiz, from the quiz and question ids** | The right answer moves around from game to game, so players can't remember "it was C". Seeding the shuffle with the ids (`option_order`) keeps the order the same after a refresh, with nothing extra stored | The server translates every tapped letter back to the stored one; answers are saved with the stored letter so stats don't depend on the shuffle |
| **Questions as code, verified before merging** | Content is reviewed like code, versioned in git and loaded the same way everywhere | Adding questions needs a commit and a deploy (an admin page would remove that) |

## Future work

- **Automatic difficulty recalibration.** Once questions have enough answers, compare how
  often each one is answered correctly with its label:
  ```sql
  SELECT q.id, q.difficulty, count(*) AS answers,
         round(100 * avg(a.is_correct::int)) AS pct_correct
  FROM answers a JOIN questions q ON q.id = a.question_id
  GROUP BY q.id, q.difficulty
  HAVING count(*) >= 30
  ORDER BY pct_correct;
  ```
  For example, an "easy" question that fewer than half the players get right could move up
  to medium, and a "hard" one that almost everyone gets right could move down. Comparing
  answers by `player_level_at_time` would separate "the question is hard" from "only weak
  players saw it".
- **HttpOnly cookie auth,** with refresh tokens and CSRF protection.
- **Frontend tests** (Vitest and React Testing Library) and end-to-end tests (Playwright).
- **A persistent paid database** (or regular backups), so accounts and scores survive the
  free database's expiry.
- **An admin page** to add, edit and retire questions (`is_active` is already in place).

## Project structure

```
.
├── .github/workflows/        # CI: tests + Docker image check on every push
├── Dockerfile                # the production image (builds React, runs FastAPI)
├── .dockerignore             # keeps .env, .git, node_modules etc. out of the image
├── render.yaml               # Render Blueprint: the production setup as code
├── docker-compose.yml        # PostgreSQL for local development
├── db/init/                  # SQL run once when the database is first created (test database)
├── docs/screenshots/         # the README's screenshots (phone size)
├── .env.example              # template for local settings (copy to .env)
├── backend/
│   ├── requirements.txt      # pinned packages the app needs to run (what Docker installs)
│   ├── requirements-dev.txt  # those plus the test tools (for development and CI)
│   ├── start.sh              # container start: migrate, seed, run the server
│   ├── pytest.ini            # pytest settings
│   ├── alembic.ini           # Alembic (migrations) settings
│   ├── alembic/versions/     # migration files: each one is a versioned schema change
│   ├── app/
│   │   ├── main.py           # creates the FastAPI app (the API) and registers the routers
│   │   ├── server.py         # production entry point: API under /api + the built React app
│   │   ├── config.py         # reads settings from .env / environment variables
│   │   ├── database.py       # database connection and per-request sessions
│   │   ├── models.py         # the database tables, as Python classes
│   │   ├── schemas.py        # shapes of the JSON the API accepts and returns
│   │   ├── security.py       # password hashing and JWT tokens
│   │   ├── deps.py           # shared dependencies (DB session, current user)
│   │   ├── quiz_engine.py    # the quiz rules: levels, streaks, points (pure functions)
│   │   └── routers/          # auth, categories, quizzes, leaderboard, me endpoints
│   ├── scripts/
│   │   ├── seed.py           # loads the quiz content (safe to re-run)
│   │   └── seed_data/        # one file per league: its clubs and questions
│   └── tests/                # pytest suite (conftest.py holds the shared setup)
└── frontend/
    ├── vite.config.js        # Vite settings, including the /api proxy
    └── src/
        ├── main.jsx          # entry point: starts React and the router
        ├── App.jsx           # layout and routes (which URL shows which page)
        ├── api.js            # helper for every backend call (adds the token, handles errors)
        ├── AuthContext.jsx   # who is logged in, shared with every page
        ├── index.css         # Tailwind theme (colours, fonts) and CSS animations
        ├── useCountdown.js   # the ticking clock shown during a quiz
        ├── sound.js          # match sounds, generated with the Web Audio API
        ├── categories.js     # finds a category's name in the /categories list
        ├── components/       # ui.jsx (Button, TextField, toggle, sheet), TabBar, Logo,
        │                     #   Wordmark, AuthForm, ProtectedRoute, PitchHeader, ScoreBug,
        │                     #   CodeTag, Shirt, LevelBars, SoundToggle, WakingUp, QuizStatus, QuestionCard,
        │                     #   CountUp, Avatar
        └── pages/            # Home, Start (log in and sign up), PlayHome, Play (the picker), Quiz, Results,
                              #   Leaderboard, NotFound
```
