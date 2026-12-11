# Technical Decisions

## Stack choices

| Area | Choice | Why |
|------|--------|-----|
| Backend | ASP.NET Core on .NET 10 | Assignment allows .NET 8+; local SDK / Docker images are 10.0 |
| ORM | EF Core + Npgsql + migrations | Schema versioning in Docker via `MigrateAsync()` |
| Frontend | React 19 + TypeScript + MUI | Faster cashier forms/tables; React 18+ requirement |
| Database | PostgreSQL 16 | Required |
| Cache | Redis 7 | Required |

## Repo layout

- `backend/` — ASP.NET Core API (+ Dockerfile)
- `frontend/` — React (Vite/TS/MUI) (+ Dockerfile)
- `loadtest/` — concurrent payment script
- Root: `docker-compose.yml`, `README.md`, `DECISIONS.md`, `AI_USAGE.md`

## Money

- All amounts are integer BDT.
- `discountPercent` is 0–100 with max 2 decimal places.
- `totalDiscount = Round(totalFee * discountPercent / 100)` using **away-from-zero** midpoint rounding (`MidpointRounding.AwayFromZero`), so 87.5 → 88.
- Enrollment snapshots course fees into `StudentCourse.FeeSnapshot` plus student totals. Later `PATCH /courses/{id}` only changes `Course.CurrentFee`.

## Branch codes

Cashiers only enter a **branch name**. `Code` is auto-generated from name initials (e.g. “Dhaka Gulshan” → `DG`) and de-duplicated with a numeric suffix if needed. Optional `code` in the API body remains for scripts/tests.

Adding courses to an **existing** program: `POST /programs/{id}/courses`.

## Receipt numbers

Format: `BBBBNNNNNN` (10 digits)

- `BBBB` = branch `ReceiptPrefix` (auto-assigned 0001, 0002, … on branch create)
- `NNNNNN` = per-branch sequence from `ReceiptSequences.NextValue`

Allocated inside the payment DB transaction with:

```sql
UPDATE "ReceiptSequences" SET "NextValue" = "NextValue" + 1 WHERE "BranchId" = @id
```

Guarantees gapless, unique numbers under concurrent cashiers / multiple API instances. Reversed receipts are never reused. Human branch `Code` (e.g. `DHK`) is separate from the numeric receipt prefix.

## Concurrency

- Same-student payment/reversal: transaction + row lock on the student (`UPDATE ... SET "Name"="Name"` / EF `ExecuteUpdate`) so concurrent cashiers serialize; then due check + receipt alloc + insert.
- Double-click / retries: required `Idempotency-Key` header; Redis SETNX stores pending then final JSON (24h TTL).
- Overpay returns **422**. Second reverse returns **409**.

## Collection “day”

- Calendar day is **Asia/Dhaka (UTC+6)** regardless of server TZ.
- Payments counted by `receivedAt` Dhaka day.
- Reversals counted by `reversedAt` Dhaka day on the **original payment’s branch**.
- Historical day reports do not change when a later reversal happens on another day.

## Redis keys

| Key | Purpose | TTL |
|-----|---------|-----|
| `idem:payment:{key}` | Payment idempotency | 24h |
| `idem:reversal:{key}` | Reversal idempotency | 24h |
| `programs:all` | Cache GET /programs | 60s (invalidate on write) |
| `students:list:*` | Cache GET /students | 30s (invalidate on enroll/pay/reverse) |
| `health:ping-count` | Health smoke counter | 24h |

Postgres remains the ledger source of truth.

## Bonus due report

`GET /branches/{branchId}/dues` returns total due for students enrolled at that branch, grouped by program. Due is computed live from snapshotted payable minus non-reversed payments.

## Entity naming

Domain type is `TrainingProgram` (table `Programs`) to avoid clashing with ASP.NET top-level `Program` class.

## Production trade-offs / what we would change

- Replace advisory locks with `SELECT … FOR UPDATE` on a dedicated lock row if we need lock introspection.
- Add auth/roles (admin vs cashier), audit log, and OpenTelemetry.
- Stronger cache invalidation (pub/sub or version tokens) instead of short TTL + key deletes.
- Cap receipt sequence overflow handling with ops alerts before 999999.
- Run API as multiple replicas behind a load balancer; Redis + DB locks already support that path.

## UI

- No login; cashier picks branch from header dropdown (stored in `localStorage`).
- Payments use selected branch as collecting branch.
- All timestamps rendered in Asia/Dhaka in the browser.
- Buttons disable while requests are in flight; idempotency keys generated per attempt.
