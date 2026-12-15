"""Production entry point: one server for the API and the React app.

In development you run two servers: uvicorn for the API and Vite for React,
with Vite forwarding /api/* to uvicorn. In production there is no Vite: React
is built into plain files (frontend/dist) and this server does both jobs:

    /api/...     -> the API from app/main.py (unchanged, so the tests still apply)
    /assets/...  -> the built JavaScript and CSS
    anything else -> a file in dist if one exists (e.g. /robots.txt);
                     a 404 if it looks like a file (has an extension, like
                     /favicon.ico) but doesn't exist;
                     otherwise index.html, so React Router can show the page

Because the browser gets the page and the API from the same address, there is
still no need for CORS settings.

Run it (from the backend folder, after `npm run build` in frontend/) with:
    uvicorn app.server:create_app --factory
"""

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.main import app as api


def create_server(frontend_dir: Path) -> FastAPI:
    """Builds the production app, serving the React build found in frontend_dir."""
    frontend_dir = frontend_dir.resolve()
    index_html = frontend_dir / "index.html"

    # Turn off this outer app's own docs: the API's docs are at /api/docs.
    server = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    # Routes are tried in the order they're added, so these come first.
    server.mount("/api", api)
    server.mount("/assets", StaticFiles(directory=frontend_dir / "assets"), name="assets")

    @server.get("/{path:path}", include_in_schema=False)
    def frontend(path: str) -> FileResponse:
        # Serve a real file only if it's inside the dist folder. Checking the
        # fully resolved path blocks tricks like "/../../.env" from reaching
        # files elsewhere on the server ("path traversal").
        requested = (frontend_dir / path).resolve()
        if requested.is_file() and requested.is_relative_to(frontend_dir):
            return FileResponse(requested)
        # A missing file (e.g. /favicon.ico, /logo.png) is a real 404. Sending
        # the HTML page instead would be a "success" with the wrong content,
        # which hides broken links.
        if Path(path).suffix:
            raise HTTPException(status_code=404, detail="Not Found")
        # Any other path is a React page, like /leaderboard or /quiz/5.
        return FileResponse(index_html)

    return server


def create_app() -> FastAPI:
    """What uvicorn calls (with --factory) to get the app, using the settings."""
    return create_server(settings.frontend_dist_dir)
