# The production image: the whole app (API + built React) in one container.
#
# It's a "multi-stage" build. Stage 1 uses Node to build React into plain
# files; stage 2 starts again from a clean Python image and copies in only
# those built files. Node, npm and node_modules are left behind, so the final
# image is smaller and has less in it that could ever need a security patch.
#
# Build and run locally:
#   docker build -t soccer-quiz .
#   docker run -p 8000:8000 -e DATABASE_URL=... -e JWT_SECRET_KEY=... soccer-quiz

# ---------- Stage 1: build the React app ----------
FROM node:26-slim AS frontend
WORKDIR /app/frontend

# Copy only the package files first, then install. Docker caches each step,
# so the slow `npm ci` is skipped on later builds unless the packages change.
COPY frontend/package.json frontend/package-lock.json ./
# `npm ci` installs exactly what package-lock.json lists (unlike `npm install`).
RUN npm ci

COPY frontend/ ./
RUN npm run build


# ---------- Stage 2: the Python server that runs in production ----------
FROM python:3.15-slim

# Don't write .pyc files, print logs immediately, and keep pip quiet and lean.
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_ROOT_USER_ACTION=ignore

WORKDIR /app/backend

# Same caching trick as above: install packages before copying the code.
# Only requirements.txt: the test tools aren't needed in production.
COPY backend/requirements.txt ./
RUN pip install -r requirements.txt

COPY backend/ ./
# The built React app, from stage 1. config.py looks for it in /app/frontend/dist.
COPY --from=frontend /app/frontend/dist /app/frontend/dist

# Don't run as root: if someone ever broke into the app, they'd only have the
# limited rights of this user.
RUN useradd --create-home appuser
USER appuser

# Render tells the app which port to listen on through $PORT.
ENV PORT=8000
EXPOSE 8000

CMD ["sh", "start.sh"]
