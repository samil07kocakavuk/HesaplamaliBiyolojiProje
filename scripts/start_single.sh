#!/bin/sh
set -eu

# Use SINGLE_DATABASE_URL when explicitly set, or preserve an external cloud
# DATABASE_URL (e.g. Neon PostgreSQL on Render). Fall back to embedded /data
# SQLite when unset or pointing at local dev/compose defaults from .env.
# Docker/Coolify env files may preserve surrounding quotes; strip them so
# SQLAlchemy receives a valid URL.
strip_quotes() {
  printf '%s' "$1" | sed -e 's/^["'"'"']//' -e 's/["'"'"']$//'
}
DATABASE_URL="$(strip_quotes "${DATABASE_URL:-}")"
SINGLE_DATABASE_URL="$(strip_quotes "${SINGLE_DATABASE_URL:-}")"

if [ -n "${SINGLE_DATABASE_URL:-}" ]; then
  export DATABASE_URL="$SINGLE_DATABASE_URL"
else
  case "${DATABASE_URL:-}" in
    ""|*@localhost*|*@127.0.0.1*|*@db:*|sqlite+aiosqlite:///./*)
      export DATABASE_URL="sqlite+aiosqlite:////data/mediapulse.db"
      ;;
  esac
fi

mkdir -p /data
python scripts/init_db.py
exec uvicorn src.backend.app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
