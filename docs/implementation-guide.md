# TicketMono — Day 1 & Day 2 Implementation Guide

This document explains what was built in Day 1 and Day 2, how it works end-to-end, and how to recreate the project from scratch. It is meant as a practical reference and interview prep guide.

## 1. Project Overview

**TicketMono** is a ticket management portal built as a **modular monolith**.

- **Backend:** NestJS + TypeScript + Prisma 8 + PostgreSQL
- **Frontend:** React + Vite + TypeScript
- **Auth:** JWT (Bearer token)
- **Roles:** `CLIENT`, `SUPPORT`

### What the app does
- Clients create and view their own tickets.
- Support agents view all tickets, update status, assign tickets, and reply.
- Clients can confirm a resolved ticket (close or reopen).
- Support can add internal notes (hidden from clients).
- Ticket history tracks important actions.
- Attachments can be uploaded/downloaded/removed (ticket-level or linked to a message).

### Repository structure
```text
ticketmono/
  docker-compose.yml
  server/      # NestJS API
  client/      # React app
  postman/     # Postman collection
  docs/        # Project docs
```

Backend modules (`server/src/modules/`):
- `auth/` — login, JWT, current user
- `users/` — user lookup, support-agent list
- `tickets/` — tickets, status workflow, assignment, policy
- `messages/` — conversation and internal notes
- `history/` — audit trail
- `attachments/` — file upload/download/delete

---

## 2. Implementation (Foundation + Core Workflow)

## Phase 0 — Setup and Architecture

### Goal
Create a single repo with a clean modular-monolith structure.

### What was done
- Created one repository containing `server/` and `client/`.
- Chose **modular monolith** architecture:
  - one backend app
  - one database
  - feature code separated by domain modules
- Added `docker-compose.yml` for local PostgreSQL.

### Database (Docker)
- Host: `localhost`
- Port: `5434` (mapped to container `5432`)
- DB: `ticketmono_db`
- User: `ticketmono`
- Password: `ticketmono`

### Why modular monolith
- Easier to develop/debug than microservices.
- Single transaction boundary (good for status + history consistency).
- Still organized by domain (`tickets`, `messages`, etc.).

---

## Phase 1 — Prisma 8 + Data Model

### Goal
Define the schema and set up migrations using the Prisma 8 contract workflow.

### Key file
- `server/src/prisma/contract.prisma`

### Enums (uppercase)
- `Role`: `CLIENT`, `SUPPORT`
- `Priority`: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`
- `Status`: `OPEN`, `IN_PROGRESS`, `PENDING`, `RESOLVED`, `CLOSED`

### Core models
- **User**
  - `id` (UUID), `name`, `email` (unique), `passwordHash`, `role`, `createdAt`
- **Ticket**
  - `subject`, `description`, `priority`, `status`, `createdById`, `assigneeId?`, timestamps
- **TicketMessage**
  - `ticketId`, `authorId`, `body`, `isInternal`, `createdAt`
- **TicketHistory**
  - `ticketId`, `actorId`, `action`, `fromValue?`, `toValue?`, `createdAt`
- **Attachment**
  - `ticketId`, `messageId?`, `uploadedById`, file metadata (`originalName`, `storedName`, `mimeType`, `sizeBytes`), `createdAt`

### Prisma 8 workflow (used in this project)
```bash
npx prisma contract emit
npx prisma migration plan
npx prisma db migrate
```

> Do **not** use `prisma migrate dev` for this project.

### Important setup fixes (Day 1)
- Server configured as ESM (`"type": "module"`) with TS `nodenext`.
- Relative imports use `.js` extensions in TS source (required by ESM/nodenext runtime behavior).
- Prisma/DB issues were resolved by resetting dev DB and reapplying contract-based migrations.

---

## Phase 2 — Authentication (JWT) and Guards

### Goal
Implement login and protect APIs with JWT + role checks.

### Key files
- `server/src/modules/auth/auth.service.ts`
- `server/src/modules/auth/auth.controller.ts`
- `server/src/modules/auth/jwt.strategy.ts`
- `server/src/common/guards/jwt-auth.guard.ts`
- `server/src/common/guards/roles.guard.ts`
- `server/src/common/decorators/current-user.decorator.ts`
- `server/src/common/decorators/roles.decorator.ts`

### Auth flow
1. Client sends `POST /auth/login` with email/password.
2. Backend finds user by email and verifies password with bcrypt.
3. Backend signs JWT payload: `{ sub: user.id, role: user.role }`.
4. Backend returns `accessToken` + user info.
5. Frontend sends token in `Authorization: Bearer <token>`.
6. `JwtAuthGuard` validates token and attaches user to request.
7. `RolesGuard` enforces `@Roles(...)` where needed.

### Endpoints
- `POST /auth/login` — login
- `GET /auth/me` — current authenticated user

### Seed data
`server/src/prisma/seed.ts` creates demo users (idempotent):

- `client@ticketmono.dev` / `Password@123` (`CLIENT`)
- `support@ticketmono.dev` / `Password@123` (`SUPPORT`)
- `support2@ticketmono.dev` / `Password@123` (`SUPPORT`)

Run:
```bash
npx -y tsx src/prisma/seed.ts
```

---

## Phase 3 — Tickets (Create/List/Detail) + Visibility Rules

### Goal
Build core ticket APIs with role-based access.

### Key files
- `server/src/modules/tickets/tickets.controller.ts`
- `server/src/modules/tickets/tickets.service.ts`
- `server/src/modules/tickets/ticket.policy.ts`
- `server/src/modules/tickets/dto/*`

### Core rules
- `CLIENT` can see only their own tickets.
- `SUPPORT` can see all tickets.
- `findOne()` is reused by other modules (messages/attachments) and throws **404** when ticket is missing or not visible (prevents leaking existence).

### Endpoints
- `POST /tickets` — create ticket
- `GET /tickets` — list tickets (role-scoped)
- `GET /tickets/:id` — ticket detail

### Ticket detail response
`GET /tickets/:id` returns ticket data plus `permissions` from `ticketPolicy.permissions(...)`, so the UI can show only valid actions.

---

## Phase 4 — Status Workflow, Assignment, and History (Audit)

### Goal
Implement real workflow rules and audit tracking.

### Key files
- `server/src/modules/tickets/statuses.ts`
- `server/src/modules/tickets/ticket.policy.ts`
- `server/src/modules/tickets/tickets.service.ts`
- `server/src/modules/history/history.service.ts`

### Status transition map
Defined in `statuses.ts`:

- `OPEN -> IN_PROGRESS`
- `IN_PROGRESS -> PENDING, RESOLVED`
- `PENDING -> IN_PROGRESS, RESOLVED`
- `RESOLVED -> CLOSED, IN_PROGRESS`
- `CLOSED -> IN_PROGRESS`

### Policy rules (centralized in `ticket.policy.ts`)
- **View:** support or ticket creator
- **Status change (support):** only for tickets they did not create, and only allowed transitions
- **Status change (client):** only for their own ticket when status is `RESOLVED` (`CLOSED` or `IN_PROGRESS`)
- **Assign:** support only, not ticket creator, and ticket not `CLOSED`
- **Internal notes:** support only
- **Reply:** not allowed when ticket is `CLOSED`

### Why policy is separated
`ticket.policy.ts` contains pure functions (no DB/framework), which makes rules easier to reason about and test.

### Transaction + audit history
Important actions write history in the same DB transaction:

- **Create ticket**
  - create ticket
  - record history action `created` (`toValue = OPEN`)
- **Change status**
  - validate transition/permission
  - update ticket status
  - record `status_changed` with `fromValue`/`toValue`
- **Assign ticket**
  - validate permission + assignee (must be SUPPORT)
  - update assignee
  - record `assigned` or `unassigned`

This prevents "state changed but no audit record".

### Endpoints
- `PATCH /tickets/:id/status`
- `PATCH /tickets/:id/assignee`
- `GET /tickets/:id/history`
- `GET /users/agents` (support only)

---

## Phase 5 — Messages (Conversation) + Internal Notes

### Goal
Add a ticket conversation thread with role-aware visibility.

### Key files
- `server/src/modules/messages/messages.controller.ts`
- `server/src/modules/messages/messages.service.ts`
- `server/src/modules/messages/dto/create-message.dto.ts`

### Rules
- User must be able to view the ticket (reuses `tickets.findOne()`).
- No new messages on `CLOSED` tickets.
- Only `SUPPORT` can post `isInternal=true`.
- Clients only see non-internal messages.

### Endpoints
- `GET /tickets/:ticketId/messages`
- `POST /tickets/:ticketId/messages`

### Frontend
- Login page + auth context (`/auth/me`)
- Ticket list/create/detail pages
- Status control, assignment control
- Message thread and history list
- UI uses backend `permissions` (backend still enforces rules)

---

## 3. Implementation (Improvements)

### Goal
Make ticket listing usable for larger datasets.

### Backend changes
`GET /tickets` now supports query params:
- `status`
- `priority`
- `assigneeId` (`me` | `unassigned` | UUID)
- `q` (search in subject/description)
- `page`
- `pageSize`

### Response shape (paginated)
```json
{
  "items": [],
  "total": 0,
  "page": 1,
  "pageSize": 10
}
```

### Service logic order
1. Apply role scope (client only sees own tickets)
2. Apply filters/search
3. Count total
4. Apply ordering + pagination
5. Return `items + total + page + pageSize`

### Frontend changes
- `client/src/pages/TicketListPage.tsx` adds filter/search/pagination controls
- Filter state syncs to URL query params (refresh/shareable links keep state)

---

## Phase  6 — Attachments (Upload/Download/Delete + Message Link)

### Goal
Allow users to attach files to tickets and optionally link them to a specific message.

### Prisma/model changes
`Attachment` includes:
- `ticketId`
- `messageId?` (nullable)
- `uploadedById`
- `originalName`, `storedName`, `mimeType`, `sizeBytes`
- `createdAt`

`messageId` behavior:
- `null` => ticket-level attachment
- non-null => attachment linked to a specific message

### Backend files
- `server/src/modules/attachments/attachments.controller.ts`
- `server/src/modules/attachments/attachments.service.ts`
- `server/src/modules/attachments/attachments.module.ts`

### Endpoints
- `GET /tickets/:ticketId/attachments` — list attachments
- `POST /tickets/:ticketId/attachments` — upload attachment (`multipart/form-data`, field `file`, optional `messageId`)
- `GET /tickets/:ticketId/attachments/:fileId` — download attachment
- `DELETE /tickets/:ticketId/attachments/:fileId` — remove attachment

### Upload/download/delete behavior
- **Access control:** all operations call `tickets.findOne(user, ticketId)` first.
- **Validation:**
  - file required
  - max size 5 MB
  - MIME allowlist (`png`, `jpeg`, `pdf`, `txt`, `docx`)
  - if `messageId` is provided, message must belong to the same ticket
- **Storage:**
  - files stored on disk in `server/uploads/`
  - stored filename is random UUID + extension
  - DB stores original filename + metadata
- **Download:**
  - streams file from disk
  - sets `Content-Type` and `Content-Disposition`
- **Delete:**
  - allowed for uploader or `SUPPORT`
  - deletes DB row and removes stored file from disk (best-effort)

### Frontend changes
- `client/src/api.ts`
  - adds attachment types/helpers (`uploadFile`, `downloadAttachment`, `deleteAttachment`)
- `client/src/pages/TicketDetailPage.tsx`
  - ticket-level attachments section (upload/list/download/remove)
- `client/src/components/MessageThread.tsx`
  - displays attachments linked to a message (`messageId` match)
  - supports attaching a file to a specific message

---

## Phase 7 — Wrap-up (Docs / Cleanup)

### Completed
- `README.md` updated (setup, workflow, API, notes)
- `postman/TicketMono.postman_collection.json` added
- `.gitignore` fixed and agent-skill folders ignored (`.agents/`, `.claude/`, `.cursor/`, `.devin/`)

---

## 4. End-to-End Flows (Interview Explanation)

## A. Login flow
1. User submits credentials to `POST /auth/login`.
2. Backend validates password (bcrypt).
3. Backend returns JWT + user.
4. Frontend stores token and calls `/auth/me`.
5. Frontend sends token on protected API requests.

## B. Create ticket flow
1. Client submits ticket form.
2. Backend creates ticket (default `OPEN`) in a transaction.
3. Backend writes history entry (`created` -> `OPEN`) in same transaction.
4. UI shows the new ticket.

## C. Status change flow
1. UI shows allowed next statuses from `ticket.permissions`.
2. User selects a status.
3. Backend validates role + transition again.
4. Backend updates ticket and inserts history row in one transaction.

## D. Message flow
1. User posts message to a ticket.
2. Backend checks ticket access and closed status.
3. Backend rejects internal note from client.
4. Message list hides internal notes from clients.

## E. Attachment flow
1. User uploads file (ticket-level or message-linked).
2. Backend validates access, file type/size, and message ownership.
3. Backend stores file on disk with random name and saves metadata in DB.
4. User downloads/deletes through ticket-scoped endpoints.

---

## 5. Key Design Decisions (Good Interview Points)

- **Modular monolith:** simple runtime, clear boundaries.
- **Policy layer (`ticket.policy.ts`):** centralized business rules; easier to test/maintain.
- **Backend enforcement:** UI uses permissions for UX, backend revalidates for security.
- **Transactions for state + history:** keeps audit trail consistent.
- **404 for hidden tickets:** avoids leaking resource existence.
- **Prisma 8 contract workflow:** explicit schema/contract/migration process.
- **Attachment safety:** ticket access checks, MIME/size validation, random stored filenames.
- **Server-side pagination/filtering:** scalable and shareable via URL query params.

---

## 6. Common Pitfalls and Fixes

### 1. `ECONNREFUSED 127.0.0.1:5434` / login fails
- **Cause:** Postgres container is not running.
- **Fix:** `docker compose up -d`

### 2. Prisma 8 workflow confusion
- **Cause:** using `prisma migrate dev` in a contract-based setup.
- **Fix:** use `contract emit` + migration plan/migrate workflow.

### 3. ESM import/runtime errors
- **Cause:** missing ESM config or missing `.js` extensions in relative imports.
- **Fix:** keep `"type": "module"`, `nodenext`, and `.js` import suffixes.

### 4. API route 404 after code changes (e.g. attachments)
- **Cause:** stale running dev server.
- **Fix:** restart `npm run start:dev`.

### 5. DB/schema mismatch errors
- **Cause:** code/contract/DB out of sync.
- **Fix:** re-emit contract, apply migrations, restart server.

---

## 7. Run From Scratch (Quick Setup)

## 1. Start database
```bash
docker compose up -d
```

## 2. Setup backend
Create `server/.env`:
```dotenv
DATABASE_URL="postgresql://ticketmono:ticketmono@localhost:5434/ticketmono_db"
JWT_SECRET="<random-secret>"
JWT_EXPIRES_IN_SECONDS=3600
```

Run:
```bash
cd server
npm install
npx prisma contract emit
npx prisma db migrate
npx -y tsx src/prisma/seed.ts
npm run start:dev
```

## 3. Setup frontend
Create `client/.env` (optional):
```dotenv
VITE_API_URL=http://localhost:3000
```

Run:
```bash
cd client
npm install
npm run dev
```

---

## 8. Build Order (If Recreating From Scratch)

1. Setup repo structure (`client/`, `server/`, docker-compose)
2. Configure Postgres + env files
3. Define Prisma schema and apply migrations
4. Implement auth (login/me/JWT/guards)
5. Implement ticket create/list/detail with role visibility
6. Implement status workflow + policy + history (transactions)
7. Implement assignment + support-agent list
8. Implement messages + internal-note rules
9. Build React pages and wire API
10. Add filters/search/pagination
11. Add attachments (DB metadata + disk storage + access control)
12. Add README/Postman and smoke test

---

## 9. Day 3 Implementation (SLA Timers & Notifications)

### Hour 1 — SLA policy + due dates on ticket creation (implemented)

**Goal:** define SLA rules in code and store due timestamps when a ticket is created.

#### What was added
- `server/src/modules/sla/sla.policy.ts`
  - SLA hours by priority (`SLA_HOURS`)
  - `dueTimes(priority, createdAt)` returns:
    - `responseDueAt`
    - `resolutionDueAt`

#### SLA rules (hours)
| Priority | First response | Resolution |
|---|---:|---:|
| CRITICAL | 4 | 24 |
| HIGH | 24 | 96 |
| MEDIUM | 48 | 120 |
| LOW | 72 | 168 |

#### Schema / migration (Prisma 8 contract workflow)
Added nullable SLA columns to `Ticket` (`server/src/prisma/contract.prisma`):
- `responseDueAt DateTime?`
- `resolutionDueAt DateTime?`
- `firstResponseAt DateTime?`
- `resolvedAt DateTime?`

Migration created/applied:
- `server/migrations/app/20261215T0635_add_sla_columns/`

Workflow used:
```bash
npx prisma contract emit
npx prisma migration plan
npx prisma db migrate
```

#### Ticket creation change
`server/src/modules/tickets/tickets.service.ts` (`create()`):
- sets `createdAt` explicitly
- computes due dates via `dueTimes(priority, createdAt)`
- stores `responseDueAt` and `resolutionDueAt` in the same transaction that creates the ticket and history record

This keeps ticket creation + history consistent and makes due times match the ticket creation time exactly.

#### Client changes (basic display)
- `client/src/api.ts`: ticket type includes SLA timestamp fields.
- `client/src/pages/TicketDetailPage.tsx`: displays response/resolution due times when present.

#### Notes
- Columns are nullable so existing tickets remain valid (`No SLA` can be shown later).
- `firstResponseAt` and `resolvedAt` are added now for next phases (not fully used yet).
- SLA flag calculation (On Track / At Risk / Breached / Met) is the next step (compute on read, do not store flag).

### Hour 2-6 (planned / next)
- Hour 2: compute SLA status on read and show badges
- Hour 3: notifications table + transactional event notifications
- Hour 4: bell UI + unread/read polling
- Hour 5: cron scheduler for SLA at-risk/breached alerts (deduped)
- Hour 6: wrap-up docs/Postman/tests

---

## 10. Current Status / Next Steps

### Current status
- Day 1 core workflow implemented (auth, tickets, status workflow, assignment, messages, history).
- Day 2 filters/search/pagination implemented.
- Day 2 attachments implemented (ticket-level + message-linked).
- Day 3 Hour 1 implemented (SLA due dates on ticket creation + schema/migration + basic due-date display).

### Next steps
- Implement SLA status calculation (`On Track / At Risk / Breached / Met`) as a pure function and return it from ticket APIs.
- Set `firstResponseAt` on first qualifying public support reply.
- Set/clear `resolvedAt` on resolve/reopen transitions.
- Add notifications (transactional) and bell UI.
- Add scheduled SLA alerts with dedupe keys.
- Add automatic assignment (remaining Day 2 item, optional if deprioritized).
