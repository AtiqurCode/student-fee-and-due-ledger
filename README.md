# Student Fee Due Ledger

Dockerized stack: ASP.NET Core API, React (Vite) frontend, PostgreSQL, Redis.

```text
.
├── backend/     # ASP.NET Core API
├── frontend/    # React (Vite)
├── docker-compose.yml
├── DECISIONS.md
└── README.md
```

## Prerequisites

- Docker Desktop (or Docker Engine + Compose v2)

## Quick start

```bash
cp .env.example .env   # optional; defaults already work
docker compose up --build
```

Then open:

| Service | URL |
|---------|-----|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:8080 |
| Health check | http://localhost:8080/api/health |

Stop:

```bash
docker compose down
```

Wipe DB/cache volumes too:

```bash
docker compose down -v
```

## Environment variables

Copy [`.env.example`](.env.example) to `.env` and change as needed.

Important ones:

- `POSTGRES_CONNECTION` — PostgreSQL connection string for the API
- `REDIS_CONNECTION` — Redis connection string for the API
- `VITE_API_URL` — backend URL used by the frontend (browser must reach this)
- `API_PORT` — host port for the API (default `8080`)
- `FRONTEND_PORT` — host port for the UI (default `5173`)

See [DECISIONS.md](DECISIONS.md) for Redis usage and stack choices.

## Local development (without Docker for app processes)

Still run dependencies with Compose:

```bash
docker compose up postgres redis
```

API:

```bash
dotnet run --project backend/StudentFeeDueLedger.csproj --urls http://localhost:8080
```

Frontend:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

## Verify integrations

```bash
curl http://localhost:8080/api/health
```

Expected JSON when healthy:

```json
{
  "status": "healthy",
  "postgres": "up",
  "redis": "up",
  "redisPingCount": "1"
}
```

`redisPingCount` increments on each health call (stored in Redis).
