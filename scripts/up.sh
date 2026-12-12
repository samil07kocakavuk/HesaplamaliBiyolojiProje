#!/bin/sh
set -eu

if [ ! -f .env ]; then
  cp .env.example .env
  echo "No .env found: created it from .env.example."
  echo "Add API keys to .env for film/series analysis; the app can still boot without them."
fi

docker compose up --build -d

echo "Waiting for backend health..."
i=0
while [ "$i" -lt 60 ]; do
  if curl -fsS http://localhost:8000/health >/dev/null 2>&1; then
    echo "MediaPulse is ready:"
    echo "  Frontend: http://localhost:3000"
    echo "  Backend:  http://localhost:8000"
    echo "  Health:   http://localhost:8000/health"
    exit 0
  fi
  i=$((i + 1))
  sleep 2
done

echo "Stack started, but health did not respond within 120 seconds."
echo "Check: docker compose ps && docker compose logs backend"
exit 1
