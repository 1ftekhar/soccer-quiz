"""Entry point: creates the FastAPI app and defines the endpoints.

Run it (from the backend folder) with:
    uvicorn app.main:app --reload
"""

from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import get_db

app = FastAPI(title="Soccer Quiz API")

# "Give me a database session" as a reusable type for endpoint parameters.
DbSession = Annotated[Session, Depends(get_db)]


@app.get("/health")
def health(db: DbSession) -> dict[str, str]:
    """Reports whether the API is running and can reach the database."""
    try:
        db.execute(text("SELECT 1"))  # the cheapest possible query
    except SQLAlchemyError:
        # 503 = "Service Unavailable": the app is up, but a dependency isn't.
        raise HTTPException(status_code=503, detail="Database unavailable")
    return {"status": "ok", "database": "ok"}
