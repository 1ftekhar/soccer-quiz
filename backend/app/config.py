"""App settings, read from environment variables or the .env file.

Keeping settings out of the code means the same code can run on your laptop,
in CI and in production, each with its own database and secrets.
"""

from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# The .env file sits in the project root, two folders above this file:
# soccer-quiz/backend/app/config.py  ->  soccer-quiz/.env
ROOT_DIR = Path(__file__).resolve().parents[2]

# The part of a database URL before "://" tells SQLAlchemy which database and
# which Python driver to use. We use PostgreSQL with the psycopg (v3) driver.
SQLALCHEMY_SCHEME = "postgresql+psycopg"


def normalize_database_url(url: str) -> str:
    """Makes a PostgreSQL URL use the psycopg driver.

    Hosting platforms such as Render hand out URLs like "postgresql://..." or
    the older "postgres://...". SQLAlchemy reads a plain "postgresql://" as
    "use the psycopg2 driver" (which we don't install), and doesn't accept
    "postgres://" at all. So both are rewritten to "postgresql+psycopg://".
    Anything else is left exactly as it is.
    """
    scheme, separator, rest = url.partition("://")
    if separator and scheme in ("postgres", "postgresql"):
        return f"{SQLALCHEMY_SCHEME}://{rest}"
    return url


class Settings(BaseSettings):
    # Each field is read from the environment variable of the same name
    # (case doesn't matter), e.g. database_url <- DATABASE_URL.
    database_url: str
    # Only needed to run the tests, so production doesn't have to set it.
    test_database_url: str | None = None

    @field_validator("database_url", "test_database_url")
    @classmethod
    def use_psycopg_driver(cls, url: str | None) -> str | None:
        return None if url is None else normalize_database_url(url)

    # Secret used to sign login tokens. Anyone who knows it can create
    # valid tokens, so it must stay private (it lives in .env, not in git).
    jwt_secret_key: str
    jwt_algorithm: str = "HS256"
    # How long a login lasts: 30 days. The app swaps it for a fresh one each
    # time it opens (POST /auth/refresh), so a player who keeps playing stays
    # logged in until they choose Log out.
    access_token_expire_minutes: int = 60 * 24 * 30

    # Where the built React app is (only used by app/server.py, in production).
    frontend_dist_dir: Path = ROOT_DIR / "frontend" / "dist"

    model_config = SettingsConfigDict(
        env_file=ROOT_DIR / ".env",
        # .env also holds POSTGRES_* values meant for Docker, so ignore extras.
        extra="ignore",
    )


# One shared settings object for the whole app.
settings = Settings()
