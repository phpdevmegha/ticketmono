# TicketMono

A ticket management portal built as a **modular monolith** with Node.js (NestJS), React, TypeScript, and PostgreSQL.

Clients raise tickets. Support agents triage them, change their status, assign them, and reply. The client can confirm the fix and close their own resolved ticket.

## Stack

| Layer | Technology |
|---|---|
| Backend | NestJS (Node.js, TypeScript) |
| Database | PostgreSQL 16 (Docker) |
| Data access | Prisma ORM 8 (release candidate, contract workflow) |
| Frontend | React + Vite + TypeScript |
| Auth | JWT with role guards (`CLIENT`, `SUPPORT`) |

## Project structure

```text
ticketmono/
├── docker-compose.yml            # PostgreSQL
├── server/                       # NestJS API (modular monolith)
│   └── src/
│       ├── modules/
│       │   ├── auth/             # Login and JWT
│       │   ├── users/            # Users and support-agent list
│       │   ├── tickets/          # Tickets, status workflow, assignment, policy
│       │   ├── messages/         # Conversation thread and internal notes
│       │   └── history/          # Audit trail
│       ├── common/               # Guards and decorators
│       ├── config/               # App config
│       ├── prisma/               # Contract, database client, seed
│       ├── app.module.ts
│       └── main.ts
└── client/                       # React app
    └── src/
        ├── api.ts
        ├── auth/
        ├── components/
        └── pages/
```

One backend and one database. Feature code is organized by module. Permission rules live in `server/src/modules/tickets/ticket.policy.ts`.

## Getting started

Requirements: Node.js 20+ (Node 22 recommended) and Docker.

### 1. Database

```bash
docker compose up -d
```

Starts PostgreSQL on `localhost:5434` (`ticketmono_db` / `ticketmono` / `ticketmono`).

### 2. Backend

Create `server/.env`:

```dotenv
DATABASE_URL="postgresql://ticketmono:ticketmono@localhost:5434/ticketmono_db"
JWT_SECRET="<output of: openssl rand -hex 32>"
JWT_EXPIRES_IN_SECONDS=3600
```

Then run:

```bash
cd server
npm install
npx prisma contract emit
npx prisma db migrate
npx -y tsx src/prisma/seed.ts
npm run start:dev          # http://localhost:3000
```

> Use the Prisma 8 contract workflow. Do not use `prisma migrate dev`.

### 3. Frontend

Create `client/.env` (optional, defaults to `http://localhost:3000`):

```dotenv
VITE_API_URL=http://localhost:3000
```

In a second terminal:

```bash
cd client
npm install
npm run dev                # http://localhost:5173
```

## Demo accounts

Created by the seed script. All use the password `Password@123` (development only).

| Email | Role |
|---|---|
| client@ticketmono.dev | CLIENT |
| support@ticketmono.dev | SUPPORT |
| support2@ticketmono.dev | SUPPORT |

The seed is idempotent (safe to run again).

## Workflow and rules

Statuses: `OPEN`, `IN_PROGRESS`, `PENDING`, `RESOLVED`, `CLOSED`.

| From | Can move to |
|---|---|
| OPEN | IN_PROGRESS |
| IN_PROGRESS | PENDING, RESOLVED |
| PENDING | IN_PROGRESS, RESOLVED |
| RESOLVED | CLOSED, IN_PROGRESS |
| CLOSED | IN_PROGRESS |

- A client sees only their own tickets. Support sees all tickets.
- Support changes status per the workflow. A client may close or reopen their own `RESOLVED` ticket.
- Support cannot change the status of, or assign, a ticket they created.
- A ticket can only be assigned to a support user, and not to the person who created it.
- Internal notes are visible to support only.
- No new messages can be added to a `CLOSED` ticket.
- Status/assignment/history changes are recorded in the same database transaction.

## API

| Method | Path | Who |
|---|---|---|
| POST | /auth/login | anyone |
| GET | /auth/me | logged in |
| GET | /tickets | logged in (role-aware) |
| POST | /tickets | logged in |
| GET | /tickets/:id | owner or support |
| PATCH | /tickets/:id/status | per policy |
| PATCH | /tickets/:id/assignee | support |
| GET | /tickets/:id/history | owner or support |
| GET | /tickets/:ticketId/messages | owner or support |
| POST | /tickets/:ticketId/messages | owner or support |
| GET | /users/agents | support |

Send the token as `Authorization: Bearer <token>`.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Failed to fetch" on login | The API or the database is not running. Start Docker, then the server. |
| Port 5434 already in use | Change the host port in `docker-compose.yml` and in `DATABASE_URL`. |
| CORS error in the browser | Open the app at `http://localhost:5173` (allowed in `server/src/main.ts`). |
| Prisma connection or authentication error | Make sure `DATABASE_URL` matches `docker-compose.yml`. |
| Login returns 401 for demo users | Run the seed command again. |
| Seed fails with module/import errors | Run it with `npx -y tsx src/prisma/seed.ts` (not `ts-node`). |
