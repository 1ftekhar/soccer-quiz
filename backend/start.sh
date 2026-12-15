#!/bin/sh
# What the Docker container runs when it starts. On Render that's after every
# deploy and every restart, so each step here must be safe to repeat.

# Stop at the first command that fails, instead of starting a broken app.
set -e

# Bring the database tables up to date. Does nothing if they already are.
alembic upgrade head

# Load the sample questions. Skips any that already exist, so it's safe to
# re-run, and new questions in seed_data.py appear on the next deploy.
python -m scripts.seed

# Start the server. "exec" makes uvicorn replace this script, so it receives
# the platform's "please shut down" signal directly and can stop cleanly.
# --host 0.0.0.0: accept connections from outside the container.
# --proxy-headers: Render sits in front of the app (it handles HTTPS), so trust
#   its headers to learn the visitor's real address and that they used https.
exec uvicorn app.server:create_app --factory \
    --host 0.0.0.0 --port "${PORT:-8000}" \
    --proxy-headers --forwarded-allow-ips="*"
