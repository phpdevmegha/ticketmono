# TicketMono

A ticket management portal built as a **modular monolith** with Node.js (NestJS), React, TypeScript, and PostgreSQL.

Clients raise tickets. Support agents triage them, change their status, assign them, and reply. The client can confirm the fix and close their own resolved ticket.

## Features

- JWT authentication (login / current user)
- Role-based access (`CLIENT`, `SUPPORT`)
- Create and view tickets
- Ticket list filters, search, and pagination
- Ticket status workflow (with transition rules)
- Assign tickets to support agents
- Ticket conversation/messages (support can add internal notes)
- Ticket attachments (upload/download/remove; can be linked to a message)
- Ticket history/audit trail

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
│       │   ├── attachments/      # Ticket/message attachments (upload/download/remove)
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
- Attachments are access-controlled by ticket visibility. Files are stored on disk under `server/uploads/` with random names (original names are stored in DB).
- Attachments can be ticket-level (`messageId = null`) or linked to a message (`messageId` set).

## API

### Auth
- `POST /auth/login` — login and receive JWT
- `GET /auth/me` — current authenticated user

### Users
- `GET /users/agents` — list support agents (support only)

### Tickets
- `GET /tickets` — list tickets (role-aware, paginated)
  - Query params: `status`, `priority`, `assigneeId` (`me`|`unassigned`|UUID), `q`, `page`, `pageSize`
  - Response: `{ items, total, page, pageSize }`
- `POST /tickets` — create a ticket
- `GET /tickets/:id` — get ticket details
- `GET /tickets/:id/history` — ticket history
- `PATCH /tickets/:id/status` — change ticket status (per policy)
- `PATCH /tickets/:id/assignee` — assign/unassign ticket (support)

### Messages
- `GET /tickets/:ticketId/messages` — list ticket messages
- `POST /tickets/:ticketId/messages` — add a message (support may mark as internal)

### Attachments
- `GET /tickets/:ticketId/attachments` — list ticket attachments
- `POST /tickets/:ticketId/attachments` — upload attachment (multipart form field: `file`, optional `messageId`)
- `GET /tickets/:ticketId/attachments/:fileId` — download attachment
- `DELETE /tickets/:ticketId/attachments/:fileId` — remove attachment (uploader or support)

Send the token as `Authorization: Bearer <token>`.

## Enums / Values

- **Roles:** `CLIENT`, `SUPPORT`
- **Priority:** `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`
- **Status:** `OPEN`, `IN_PROGRESS`, `PENDING`, `RESOLVED`, `CLOSED`

## Useful Commands

### Server (`server/`)

```bash
npm run start:dev    # run backend in watch mode
npm run build        # build backend
npx prisma contract emit
npx prisma db migrate
npx -y tsx src/prisma/seed.ts
```

### Client (`client/`)

```bash
npm run dev          # start Vite dev server
npm run build        # production build
```

## Notes

- This project uses **Prisma 8** contract workflow. Do not use `prisma migrate dev`.
- The server is ESM (`"type": "module"`) and uses `nodenext` module resolution; local TS scripts (like the seed) should be run with `tsx`.
- If you change backend config (e.g. `tsconfig`/`package.json`) while watch mode is running, restart `npm run start:dev`.
- Uploaded files are stored in `server/uploads/` (gitignored). Do not commit uploaded files.
- Day 2 planned auto-assignment is not implemented yet.
