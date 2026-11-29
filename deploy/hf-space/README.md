---
title: MediaPulse API
emoji: 🎬
colorFrom: indigo
colorTo: purple
sdk: docker
app_port: 7860
pinned: false
---

# MediaPulse API

FastAPI backend for MediaPulse. The Dockerfile clones the public project
repository and starts the API on port 7860.

Set these in **Settings → Variables and secrets**:

Secrets:
- `DATABASE_URL` (Neon pooled connection string)
- `TMDB_READ_TOKEN`
- `TRAKT_CLIENT_ID`
- `YOUTUBE_API_KEY`
- `GEMINI_API_KEY`
- `ADMIN_TOKEN`
- `CORS_ORIGINS` (e.g. `http://localhost:3000,https://your-app.vercel.app`)

Variables:
- `GEMINI_MODEL=gemini-3.5-flash-lite`
- `GEMINI_FALLBACK_MODELS=gemini-3.1-flash-lite`
