# Technical Decisions

## Stack choices

| Area | Choice | Why |
|------|--------|-----|
| Backend | ASP.NET Core on .NET 10 | Assignment allows .NET 8+, local SDK is 10; Docker uses `mcr.microsoft.com/dotnet/*:10.0` |
| ORM | EF Core + Npgsql | First-class Postgres support, simple schema bootstrap for the API |
| Frontend | React 19 + Vite (JavaScript) | Fast tooling, React 18+ requirement |
| UI | Plain CSS | Keep the Docker/scaffold thin; swap in a UI kit when domain screens land |
| Database | PostgreSQL 16 | Required |
| Cache | Redis 7 | Required |

## Environment variables

| Variable | Used by | Purpose |
|----------|---------|---------|
| `ConnectionStrings__Postgres` / `POSTGRES_CONNECTION` | API | PostgreSQL connection string |
| `ConnectionStrings__Redis` / `REDIS_CONNECTION` | API | Redis endpoint |
| `VITE_API_URL` | Frontend build | Browser-facing backend base URL (default `http://localhost:8080`) |
| `API_PORT` | Compose | Host port for API (default `8080`) |
| `FRONTEND_PORT` | Compose | Host port for UI (default `5173`) |
| `POSTGRES_*` / `REDIS_PORT` | Compose | DB/cache credentials and published ports |

## What we store in Redis

**Current (wired now)**

- Key: `StudentFeeDueLedger:health:ping-count`
- Value: integer counter
- TTL: 24 hours
- Purpose: prove Redis connectivity on `/api/health` and keep a cheap shared counter across API instances

**Planned for domain features**

- Cached student fee-due summaries / list pages (read-heavy, invalidate on payment or fee mutation)
- Short-lived idempotency keys for payment submissions if needed

Rationale: health-check traffic is a deliberate smoke test for Docker wiring. Domain cache keys will sit under the same `StudentFeeDueLedger:` instance prefix once fee entities exist.

## Repo layout

- `backend/` — ASP.NET Core API (+ its Dockerfile)
- `frontend/` — React (Vite) app (+ its Dockerfile)
- Root keeps `docker-compose.yml`, `README.md`, `DECISIONS.md`, and env samples

## Docker layout

- `postgres`, `redis`, `api`, `frontend` in one `docker-compose.yml`
- API build context is `./backend`; frontend build context is `./frontend`
- API listens on container port `8080` → host `localhost:8080`
- Frontend nginx serves the Vite build on host `localhost:5173`
- Frontend build bakes `VITE_API_URL` so the browser calls the published API port, not the Docker-internal hostname
