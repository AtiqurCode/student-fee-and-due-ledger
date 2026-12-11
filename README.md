# Fee Ledger — Student Fee & Due Ledger

Multi-branch fee collection system for an IT training institute: **branches → programs → courses → enrollments → payments → reports**.

Cashiers pick a branch in the header (no login), enroll students with discounts, take money with **gapless branch-prefixed receipts**, reverse mistakes, and run **Dhaka-calendar** collection reports by day / month / range / year.

| | |
|---|---|
| **Frontend** | http://localhost:5173 |
| **API** | http://localhost:8080 |
| **Health** | http://localhost:8080/api/health |
| **pgAdmin** | http://localhost:5050 |
| **Redis Insight** | http://localhost:5540 |
| **Stack** | ASP.NET Core (.NET 10) · React 19 + TypeScript + MUI · PostgreSQL 16 · Redis 7 · Docker Compose |

---

## Table of contents

1. [Demo video](#demo-video)
2. [Screenshots](#screenshots)
3. [Quick start (Docker)](#quick-start-docker)
4. [Repository layout](#repository-layout)
5. [System architecture](#system-architecture)
6. [Database architecture](#database-architecture)
7. [How components communicate](#how-components-communicate)
8. [Core domain rules](#core-domain-rules)
9. [API reference](#api-reference)
10. [Local development](#local-development)
11. [Demo data](#demo-data)
12. [Load & smoke tests](#load--smoke-tests)
13. [Troubleshooting](#troubleshooting)
14. [Further reading](#further-reading)

---

## Demo video

End-to-end product walkthrough (setup, enroll, collect fees, reports):

<div>
  <a href="https://www.loom.com/share/9fd945b5d99848be86ac82b391c5627e">
    <p>Student Fee & Due Ledger - Project Walkthrough - Watch Video</p>
  </a>
  <a href="https://www.loom.com/share/9fd945b5d99848be86ac82b391c5627e">
    <img style="max-width:300px;" src="https://www.loom.com/v1/videos/9fd945b5d99848be86ac82b391c5627e/thumbnail.gif" alt="Student Fee & Due Ledger - Project Walkthrough" />
  </a>
</div>

---

## Screenshots

Thumbnails are scaled for the grid only — **click any image** to open the original full-resolution PNG.

<table>
  <tr>
    <td align="center" valign="top" width="33%">
      <a href="docs/screenshots/Home.png" title="Open full resolution">
        <img src="docs/screenshots/Home.png" alt="Home dashboard" width="100%" />
      </a>
      <br />
      <sub><b>Home</b> — KPIs & highest dues</sub>
    </td>
    <td align="center" valign="top" width="33%">
      <a href="docs/screenshots/Students.png" title="Open full resolution">
        <img src="docs/screenshots/Students.png" alt="Students list" width="100%" />
      </a>
      <br />
      <sub><b>Students</b> — search, filters, take money</sub>
    </td>
    <td align="center" valign="top" width="33%">
      <a href="docs/screenshots/Students%20Details.png" title="Open full resolution">
        <img src="docs/screenshots/Students%20Details.png" alt="Student detail" width="100%" />
      </a>
      <br />
      <sub><b>Student detail</b> — pay, PDF, reverse</sub>
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" width="33%">
      <a href="docs/screenshots/Students%20Enroll.png" title="Open full resolution">
        <img src="docs/screenshots/Students%20Enroll.png" alt="Enroll student" width="100%" />
      </a>
      <br />
      <sub><b>Enroll</b> — courses & discount preview</sub>
    </td>
    <td align="center" valign="top" width="33%">
      <a href="docs/screenshots/Branch%20Reports.png" title="Open full resolution">
        <img src="docs/screenshots/Branch%20Reports.png" alt="Collection reports" width="100%" />
      </a>
      <br />
      <sub><b>Reports</b> — day / month / range / year</sub>
    </td>
    <td align="center" valign="top" width="33%">
      <a href="docs/screenshots/Setup.png" title="Open full resolution">
        <img src="docs/screenshots/Setup.png" alt="Setup branches" width="100%" />
      </a>
      <br />
      <sub><b>Setup</b> — branches & receipt prefixes</sub>
    </td>
  </tr>
</table>

---

## Quick start (Docker)

**Prerequisite:** Docker Desktop with Compose v2.

```bash
# from repo root
cp .env.example .env          # optional — defaults already work
docker compose down -v        # clean volumes on first run / schema reset
docker compose up --build
```

Then open **http://localhost:5173**, pick a branch (or click **Demo** / **Load demo**), and collect fees.

| Command | Purpose |
|---------|---------|
| `docker compose up --build` | Build & start all services |
| `docker compose down` | Stop containers (keep data) |
| `docker compose down -v` | Stop and wipe Postgres/Redis volumes |

| Service | Host URL / port |
|---------|-----------------|
| Frontend (nginx) | http://localhost:5173 |
| API | http://localhost:8080 |
| PostgreSQL | `localhost:5432` |
| Redis | `localhost:6379` |
| **pgAdmin** (Postgres UI) | http://localhost:5050 |
| **Redis Insight** | http://localhost:5540 |

### Database / Redis browser tools

Compose also starts management UIs so you can inspect data without CLI clients:

| Tool | URL | Login / connect |
|------|-----|-----------------|
| **pgAdmin** | http://localhost:5050 | Email **`admin@example.com`** (full address with `@`) · password **`admin123`**. Then open **Fee Ledger Postgres** and enter DB password `postgres` when prompted. If login fails after changing env, reset: `docker compose stop pgadmin && docker compose rm -f pgadmin && docker volume rm studentfeedueledger_pgadmin_data && docker compose up -d pgadmin` |
| **Redis Insight** | http://localhost:5540 | Add database → host **`redis`**, port **`6379`**, no username/password. URL: `redis://redis:6379` (use `redis`, not `127.0.0.1` — Insight runs inside Docker). |

Ports: `PGADMIN_PORT`, `REDIS_INSIGHT_PORT` in `.env`.

Health check:

```bash
curl http://localhost:8080/api/health
```

Expected shape: `{ "status": "healthy", "postgres": "up", "redis": "up", ... }`.

---

## Repository layout

```text
StudentFeeDueLedger/
├── backend/                 # ASP.NET Core Web API (.NET 10)
│   ├── Controllers/         # HTTP endpoints
│   ├── Services/            # Business logic, receipts, seed, cache
│   ├── Contracts/           # Request/response DTOs
│   ├── Data/                # EF entities + migrations
│   ├── Domain/              # MoneyMath, DhakaTime
│   └── Dockerfile
├── frontend/                # React 19 + TypeScript + MUI (Vite)
│   ├── src/pages/           # Home, Students, Enroll, Reports, Setup
│   ├── src/api/             # Typed fetch client
│   ├── src/context/         # Branch selection (localStorage)
│   └── Dockerfile
├── loadtest/                # Node smoke + concurrent payment scripts
├── docs/screenshots/        # UI references used in this README
├── docker-compose.yml
├── .env.example
├── DECISIONS.md             # Why we chose X over Y
└── AI_USAGE.md              # AI assist disclosure for reviewers
```

---

## System architecture

### High-level components

```text
┌─────────────────┐     HTTP JSON      ┌──────────────────────┐
│  React + MUI UI │ ─────────────────► │  ASP.NET Core API    │
│  :5173 (nginx)  │ ◄───────────────── │  :8080               │
└─────────────────┘   VITE_API_URL     └──────────┬───────────┘
                                                  │
                         ┌────────────────────────┼────────────────────────┐
                         │                        │                        │
                         ▼                        ▼                        ▼
                  ┌─────────────┐          ┌─────────────┐          ┌─────────────┐
                  │ PostgreSQL  │          │    Redis    │          │  Filesystem │
                  │  ledger DB  │          │ idem+cache  │          │  migrations │
                  │    :5432    │          │    :6379    │          │  (EF Core)  │
                  └─────────────┘          └─────────────┘          └─────────────┘
```

### Runtime (Docker Compose)

```mermaid
flowchart LR
  Browser["Browser"]
  UI["frontend<br/>nginx :5173"]
  API["api<br/>ASP.NET :8080"]
  PGA["pgAdmin :5050"]
  RI["Redis Insight :5540"]
  PG[(postgres :5432)]
  RD[(redis :6379)]

  Browser -->|UI assets| UI
  Browser -->|REST JSON<br/>VITE_API_URL| API
  Browser -->|inspect SQL| PGA
  Browser -->|inspect keys| RI
  API -->|EF Core / Npgsql| PG
  API -->|idempotency + short caches| RD
  PGA --> PG
  RI --> RD
```

### Backend layering

```mermaid
flowchart TB
  subgraph HTTP
    C[Controllers]
  end
  subgraph Application
    S[Services<br/>Branch / Program / Student / Payment / Collection / Seed]
    D[Domain<br/>MoneyMath · DhakaTime]
  end
  subgraph Infrastructure
    EF[AppDbContext + Migrations]
    R[Redis DistributedCache]
  end

  C --> S
  S --> D
  S --> EF
  S --> R
```

**Roles of each store**

| Store | Owns |
|-------|------|
| **PostgreSQL** | Source of truth — students, fees, payments, receipts, reversals |
| **Redis** | Idempotency keys (24h), short-lived list/program caches, health ping counter |
| **Browser localStorage** | Selected cashier branch id |

---

## Database architecture

### Entity relationship

```mermaid
erDiagram
  BRANCH ||--o{ TRAINING_PROGRAM : "has"
  BRANCH ||--|| RECEIPT_SEQUENCE : "owns"
  BRANCH ||--o{ STUDENT : "home"
  BRANCH ||--o{ PAYMENT : "collects"
  TRAINING_PROGRAM ||--o{ COURSE : "contains"
  TRAINING_PROGRAM ||--o{ STUDENT : "enrolls"
  STUDENT ||--o{ STUDENT_COURSE : "snapshots"
  COURSE ||--o{ STUDENT_COURSE : "referenced"
  STUDENT ||--o{ PAYMENT : "pays"
  PAYMENT ||--o| PAYMENT_REVERSAL : "may reverse"

  BRANCH {
    string Id PK
    string Code UK
    string Name
    int ReceiptPrefix UK
  }

  RECEIPT_SEQUENCE {
    string BranchId PK
    int NextValue
  }

  TRAINING_PROGRAM {
    string Id PK
    string BranchId FK
    string Name
  }

  COURSE {
    string Id PK
    string ProgramId FK
    string Name
    int CurrentFee
  }

  STUDENT {
    string Id PK
    string BranchId FK
    string ProgramId FK
    string Mobile UK
    float DiscountPercent
    int TotalFee
    int TotalDiscount
    int TotalPayable
  }

  STUDENT_COURSE {
    string Id PK
    string StudentId FK
    string CourseId FK
    int FeeSnapshot
    int DiscountAmount
  }

  PAYMENT {
    string Id PK
    string StudentId FK
    string BranchId FK
    int Amount
    string ReceiptNumber UK
    boolean IsReversed
    string ReceivedAt
  }

  PAYMENT_REVERSAL {
    string Id PK
    string PaymentId FK
    string Reason
    string ReversedAt
  }
```

> EF maps `TrainingProgram` → table `Programs` (avoids clashing with ASP.NET’s `Program` class).

### Money & snapshots

```text
Enrollment
  Course.CurrentFee  ──snapshot──►  StudentCourse.FeeSnapshot
  discount %         ──► DiscountAmount (half-up)
  Student.TotalPayable = Σ fee − Σ discount

Later PATCH /courses/{id} only updates Course.CurrentFee
Existing StudentCourse rows stay locked forever
```

### Receipt numbers

Format: **10 digits** `PPPPssssss` (no separators)

| Part | Example | Meaning |
|------|---------|---------|
| `PPPP` | `0001` | Branch `ReceiptPrefix` (shown in Setup) |
| `ssssss` | `000009` | Per-branch gapless sequence |

Example: Dhaka Gulshan prefix `0001` → first receipts `0001000001`, `0001000002`, …

Allocated inside the payment transaction:

```sql
UPDATE "ReceiptSequences"
SET "NextValue" = "NextValue" + 1
WHERE "BranchId" = @id;
```

Reversed receipts are **never** reused.

---

## How components communicate

### Browser → API

- JSON over HTTP (`Content-Type: application/json`)
- Base URL from `VITE_API_URL` (baked into the frontend image at build time)
- Payment / reverse require header: `Idempotency-Key: <uuid>`
- Errors: `{ "message": "...", "errors": { "field": ["..."] } }` with `400` / `409` / `422`

### Typical cashier payment flow

```mermaid
sequenceDiagram
  actor Cashier
  participant UI as React UI
  participant API as ASP.NET API
  participant Redis
  participant PG as PostgreSQL

  Cashier->>UI: Take money (amount)
  UI->>API: POST /students/{id}/payments<br/>Idempotency-Key
  API->>Redis: SETNX idem key (pending)
  alt duplicate key
    Redis-->>API: existing response
    API-->>UI: cached 200 / prior status
  else first attempt
    API->>PG: BEGIN
    API->>PG: lock student row
    API->>PG: due check (reject overpay → 422)
    API->>PG: bump ReceiptSequences
    API->>PG: INSERT Payment
    API->>PG: COMMIT
    API->>Redis: store final JSON (24h)
    API-->>UI: receipt + balances
  end
  UI-->>Cashier: toast + refreshed ledger
```

### Collection report query params

`GET /branches/{id}/collections` accepts **one** of:

| Mode | Query | Example |
|------|-------|---------|
| Day | `date=YYYY-MM-DD` | `?date=2026-12-11` |
| Month | `month=YYYY-MM` | `?month=2026-12` |
| Year | `year=YYYY` | `?year=2026` |
| Range | `from` + `to` | `?from=2026-12-01&to=2026-12-11` |

Calendar boundaries use **Asia/Dhaka (UTC+6)** regardless of server timezone.

### Frontend internal wiring

```text
App shell (branch dropdown)
  └─ BranchProvider → localStorage
Pages → api/client.ts → fetch(VITE_API_URL + path)
Timestamps rendered with Intl timeZone: Asia/Dhaka
```

---

## Core domain rules

| Rule | Behavior |
|------|----------|
| Currency | Integer **BDT** only |
| Discount | `0–100`, max 2 decimals; midpoint **away from zero** (87.5 → 88) |
| Unique names | Branch names unique globally; program names unique **per branch** |
| Unique mobile | One student record per mobile |
| Overpay | **422** |
| Double reverse | **409** |
| Idempotent retry | Same `Idempotency-Key` returns stored result |
| Collection day | Payments by `receivedAt` Dhaka day; reversals by `reversedAt` Dhaka day |
| Concurrent cashiers | Student row lock serializes pay/reverse on the same student |

---

## API reference

| Method | Path | Notes |
|--------|------|-------|
| `POST` | `/branches` | `{ "name" }` — code + receipt prefix auto |
| `GET` | `/branches` | |
| `POST` | `/programs` | `{ branchId, name, courses[] }` |
| `GET` | `/programs` | Redis-cached ~60s |
| `POST` | `/programs/{id}/courses` | Add course to existing program |
| `PATCH` | `/courses/{courseId}` | `{ "fee" }` — future enrollments only |
| `POST` | `/students` | Enrollment |
| `GET` | `/students?q=` | Search name / mobile |
| `GET` | `/students/{id}` | Full ledger |
| `POST` | `/students/{id}/payments` | Requires `Idempotency-Key` |
| `POST` | `/payments/{id}/reversal` | Requires `Idempotency-Key` + reason |
| `GET` | `/branches/{id}/collections` | See period filters above |
| `GET` | `/branches/{id}/dues` | Due by program |
| `POST` | `/demo/seed?force=true` | Wipe + reseed demo |
| `GET` | `/api/health` | Postgres + Redis probe |

---

## Environment variables

Copy from [`.env.example`](.env.example). Important knobs:

| Variable | Purpose | Default |
|----------|---------|---------|
| `API_PORT` | Host port for API | `8080` |
| `FRONTEND_PORT` | Host port for UI | `5173` |
| `VITE_API_URL` | Browser → API base (build arg) | `http://localhost:8080` |
| `POSTGRES_CONNECTION` / `ConnectionStrings__Postgres` | API → Postgres | compose service DNS |
| `REDIS_CONNECTION` / `ConnectionStrings__Redis` | API → Redis | `redis:6379` |
| `POSTGRES_*` | DB name/user/password/port | see `.env.example` |
| `PGADMIN_PORT` / `PGADMIN_EMAIL` / `PGADMIN_PASSWORD` | pgAdmin UI | `5050` / `admin@example.com` / `admin123` |
| `REDIS_INSIGHT_PORT` | Redis Insight UI | `5540` |

> Rebuild the **frontend** image after changing `VITE_API_URL` (`docker compose up --build frontend`).

---

## Local development

Run infra in Docker; apps on the host:

```bash
docker compose up postgres redis

# API
dotnet run --project backend/StudentFeeDueLedger.csproj --urls http://localhost:8080

# UI (new terminal)
cd frontend
cp .env.example .env    # VITE_API_URL=http://localhost:8080
npm install
npm run dev             # http://localhost:5173
```

For host→Postgres when API runs outside Compose, set:

```text
ConnectionStrings__Postgres=Host=localhost;Port=5432;Database=student_fee_due_ledger;Username=postgres;Password=postgres
ConnectionStrings__Redis=localhost:6379
```

---

## Demo data

- Empty DB **auto-seeds** on API startup.
- Or **Demo** in the header / **Load demo** on Setup.
- Or force wipe + reseed:

```bash
curl -X POST "http://localhost:8080/demo/seed?force=true"
```

Creates sample branches (with unique names + prefixes), programs, students, payments, and one reversal for demos.

### Suggested walkthrough

1. Open http://localhost:5173 → select **Dhaka Gulshan**
2. **Home** → open a due student → **Take money**
3. **Students** → search / filter **Has due**
4. **Reports** → Day / Month / Year collections + Branch dues
5. **Setup** → inspect receipt prefixes; add a course to an existing program
6. **Enroll** → add courses for an existing mobile or create a new student

---

## Load & smoke tests

Requires Node 18+ and a running API.

```bash
# Business-rule smoke (discount, receipt length, idempotency, overpay, reverse)
node loadtest/smoke.mjs

# Concurrent 1 BDT payments — expect unique receipts, no overpay
node loadtest/concurrent-payments.mjs
# CONCURRENCY=40 AMOUNT=1 node loadtest/concurrent-payments.mjs
```

### Sample concurrent result

```text
concurrency=20 amount=1
http_success=20 http_fail=0
unique_receipts=20
PASS: no duplicate receipts; paid did not exceed payable
```

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Frontend calls wrong host | Set `VITE_API_URL` and **rebuild** frontend image |
| API unhealthy / migrate errors | `docker compose down -v && docker compose up --build` |
| Duplicate branch/program names | Expected — API returns **409**; names must be unique |
| Port already in use | Change `API_PORT` / `FRONTEND_PORT` / `POSTGRES_PORT` in `.env` |
| Stale UI after pull | Hard refresh browser; rebuild: `docker compose up --build frontend` |
| Empty lists after seed | Pick a branch in the header dropdown |

---

## Further reading

| Doc | Content |
|-----|---------|
| [DECISIONS.md](DECISIONS.md) | Stack choices, concurrency, Redis keys, production trade-offs |
| [AI_USAGE.md](AI_USAGE.md) | Where AI helped and what was corrected manually |
| [`loadtest/`](loadtest/) | Smoke + concurrency scripts |

---

**License / assignment:** take-home style ledger demo — no production auth. Add roles, audit log, and TLS before any real deployment.
