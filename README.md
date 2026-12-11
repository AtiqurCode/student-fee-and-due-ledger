# Student Fee Due Ledger

IT training institute ledger: branches, programs/courses, enrollment with discount, payments with gapless receipts, reversals, and daily collection reports.

```text
.
├── backend/      # ASP.NET Core API (.NET 10)
├── frontend/     # React 19 + TypeScript + MUI
├── loadtest/     # concurrent payment script
├── docker-compose.yml
├── DECISIONS.md
└── AI_USAGE.md
```

## Prerequisites

- Docker Desktop (Compose v2)

## Quick start

```bash
cp .env.example .env   # optional
docker compose down -v # first time / schema reset
docker compose up --build
```

| Service | URL |
|---------|-----|
| Frontend | http://localhost:5173 |
| API | http://localhost:8080 |
| Health | http://localhost:8080/api/health |

Stop: `docker compose down`  
Reset DB/cache: `docker compose down -v`

## Environment variables

| Variable | Purpose |
|----------|---------|
| `POSTGRES_CONNECTION` / `ConnectionStrings__Postgres` | API → PostgreSQL |
| `REDIS_CONNECTION` / `ConnectionStrings__Redis` | API → Redis |
| `VITE_API_URL` | Frontend browser → API base URL |
| `API_PORT` | Host port for API (default 8080) |
| `FRONTEND_PORT` | Host port for UI (default 5173) |

See `.env.example`.

## Local dev (apps outside Docker)

```bash
docker compose up postgres redis
dotnet run --project backend/StudentFeeDueLedger.csproj --urls http://localhost:8080
cd frontend && cp .env.example .env && npm install && npm run dev
```

## UI screens

1. **Setup** — create branches, programs+courses, update course fees  
2. **Enroll** — student name/mobile, program, multi-course, discount %; shows payable preview  
3. **Students** — list/search; payable / paid / due  
4. **Student details** — snapshots, take payment, reverse with reason  
5. **Collections** — branch + Dhaka date report  
6. **Dues** — bonus branch due report by program  

Header **Cashier branch** dropdown sets the collecting branch (no login).

## API (required + bonus)

| Method | Path | Notes |
|--------|------|-------|
| POST | `/branches` | |
| GET | `/branches` | |
| POST | `/programs` | body includes `courses[]` |
| GET | `/programs` | |
| PATCH | `/courses/{courseId}` | `{ "fee": number }` |
| POST | `/students` | enrollment |
| GET | `/students?q=` | search name/mobile |
| GET | `/students/{id}` | full ledger |
| POST | `/students/{id}/payments` | header `Idempotency-Key` required |
| POST | `/payments/{id}/reversal` | header `Idempotency-Key` required |
| GET | `/branches/{id}/collections` | Collections for period: `date=YYYY-MM-DD`, `month=YYYY-MM`, `year=YYYY`, or `from`+`to` |
| GET | `/branches/{id}/dues` | bonus |

Errors return JSON `{ "message": "...", "errors": { ... } }` with 400 / 409 / 422 as appropriate.

## Demo data

Empty DB auto-seeds on API startup. Or click **Load demo** in the header / Setup, or:

```bash
curl -X POST "http://localhost:8080/demo/seed?force=true"
```

Creates 3 branches (Dhaka / Chattogram / Sylhet), 4 programs, 12 students, sample payments + one reversal.

## Demo walkthrough

1. Open http://localhost:5173 → pick **Dhaka Gulshan** in the header  
2. Home shows due students — tap one → **Take money** (quick amount chips)  
3. Students list: live search, filter Has due, row click opens ledger  
4. Reports: daily collection + branch dues in one place  
5. Setup / Enroll still available for admin flows  


## Load test

Script: [`loadtest/concurrent-payments.mjs`](loadtest/concurrent-payments.mjs) (Node 18+)

```bash
# API must be running
node loadtest/concurrent-payments.mjs
# optional:
# CONCURRENCY=40 AMOUNT=1 node loadtest/concurrent-payments.mjs
```

Smoke rules check: `node loadtest/smoke.mjs`

### Sample result (local Docker API, verified)

```text
concurrency=20 amount=1
http_success=20 http_fail=0
unique_receipts=20
totalPaid=20 due=980
expected_paid=20
PASS: no duplicate receipts; paid did not exceed payable
```

Also verified via `node loadtest/smoke.mjs`: discount 15% on 35000 → 5250/29750, receipt length 10, idempotent replay, overpay 422, second reverse 409, collections + dues OK.

Interpretation: 20 parallel 1 BDT payments on a 1000 BDT payable student produced 20 distinct receipts and no overpay. Failures under higher concurrency for larger amounts are expected **422** once due is exhausted.

## Verify health

```bash
curl http://localhost:8080/api/health
```

## Design notes

See [DECISIONS.md](DECISIONS.md). AI assist notes: [AI_USAGE.md](AI_USAGE.md).
