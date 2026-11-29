#!/bin/sh
set -eu

python scripts/init_db.py

exec uvicorn src.backend.app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
