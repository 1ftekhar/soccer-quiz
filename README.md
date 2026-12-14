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

1. Create your local settings file:
   ```bash
   cp .env.example .env
   ```
2. Start the database:
   ```bash
   docker compose up -d
   ```
3. Check that it's running and healthy:
   ```bash
   docker compose ps
   ```

_More steps (backend, frontend, tests) will be added as the project grows._

## Project structure

```
.
├── docker-compose.yml   # PostgreSQL for local development
├── db/init/             # SQL run once when the database is first created
├── .env.example         # template for local settings (copy to .env)
└── README.md
```
