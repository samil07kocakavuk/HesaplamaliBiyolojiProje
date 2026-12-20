# Full application image: backend + exported Next.js frontend on one port.
# For the three-service development stack, use docker compose (backend target).
FROM node:22-alpine AS frontend-build

WORKDIR /app
COPY src/frontend/package.json src/frontend/package-lock.json ./
RUN npm ci --ignore-scripts
COPY src/frontend ./
ENV NEXT_OUTPUT_EXPORT=1
ENV NEXT_PUBLIC_API_URL=
RUN npm run build

FROM python:3.13-slim AS backend

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app

WORKDIR /app
COPY src/backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir --only-binary :all: -r requirements.txt
COPY src ./src
COPY scripts ./scripts
RUN find scripts -type f -name '*.sh' -exec sed -i 's/\r$//' {} +
RUN useradd --create-home --uid 10001 appuser && chown -R appuser:appuser /app
USER appuser
EXPOSE 8000
CMD ["sh", "scripts/start.sh"]

FROM python:3.13-slim AS standalone

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app \
    DATABASE_URL=sqlite+aiosqlite:////data/mediapulse.db \
    STATIC_DIR=/app/static \
    PORT=8000

WORKDIR /app
COPY --from=backend /usr/local/lib/python3.13/site-packages /usr/local/lib/python3.13/site-packages
COPY --from=backend /usr/local/bin /usr/local/bin
COPY --from=backend /app /app
COPY --from=frontend-build /app/out /app/static

RUN useradd --create-home --uid 10001 appuser \
    && mkdir -p /data \
    && chown -R appuser:appuser /app /data
USER appuser
VOLUME ["/data"]
EXPOSE 8000
CMD ["sh", "scripts/start_single.sh"]
