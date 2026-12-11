# AI usage

Tool: **Cursor (Composer / Auto agent)** for scaffolding, Docker wiring, domain/API implementation, React+MUI UI, and docs.

## Where AI helped

- Initial .NET + Vite scaffold, Docker Compose (Postgres/Redis/API/frontend)
- Domain model, EF migrations, money/receipt/concurrency services
- Required REST controllers and validation/error shape
- Frontend migration to TypeScript + MUI screens and API client
- Load-test shell script and README/DECISIONS drafts

## Where AI was wrong / corrected

1. Nested `StudentFeeDueLedger/StudentFeeDueLedger` folder — flattened to repo root, then restructured to `backend/` + `frontend/` as required.
2. Suggested Redis-only correctness — ledger stays in Postgres; Redis limited to idempotency + short caches (documented).
3. Entity named `Program` collided with ASP.NET top-level `Program` — renamed to `TrainingProgram` (table still `Programs`).
4. `EnsureCreated` replaced with EF migrations for repeatable Docker schema.
5. `FROM SQL … FOR UPDATE` / `pg_advisory_xact_lock` via EF `ExecuteSql` failed at runtime — switched to transactional student row lock with EF `ExecuteUpdate` (no-op column set).
6. Frontend scaffold was JS; assignment choice was TS + MUI — migrated explicitly.
7. NuGet package major mismatch (Npgsql 11 vs net10) — pinned EF/Npgsql 10.x.

## What was reviewed manually

- Receipt gapless rule and collection-day (Asia/Dhaka) semantics against the brief
- Overpay 422 / reverse 409 / idempotency headers
- Fee snapshot immutability after enrollment
- UI double-submit disabled buttons + Idempotency-Key
- Docker ports (`8080` API, env-configurable DB/Redis/API URL)
