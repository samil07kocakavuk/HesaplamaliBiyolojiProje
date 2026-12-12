.PHONY: up down logs ps test lint health

up:
	sh scripts/up.sh

down:
	docker compose down

logs:
	docker compose logs -f --tail=100

ps:
	docker compose ps

health:
	curl -fsS http://localhost:8000/health

test:
	./.venv/Scripts/python.exe -m pytest tests/backend -q
	cd src/frontend && npx tsc --noEmit && npm run test:e2e

lint:
	./.venv/Scripts/python.exe -m ruff check src/backend tests scripts
