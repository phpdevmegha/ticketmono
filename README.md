# TicketMono

TicketMono is a simple ticketing application built as a single-repo monolithic project with a **NestJS** backend and a **React (Vite)** frontend.

## Features

- JWT authentication (login / current user)
- Role-based access (`CLIENT`, `SUPPORT`)
- Create and view tickets
- Ticket status workflow (with transition rules)
- Assign tickets to support agents
- Ticket conversation/messages (support can add internal notes)
- Ticket history/audit trail

## Project Structure

```text
.
├── client/                 # React + Vite frontend
│   └── src/
│       ├── api.ts          # API client
│       ├── auth/           # Auth context + route guard
│       ├── components/     # UI components (status/assign/messages/history)
│       └── pages/          # Login, ticket list/detail/create pages
├── server/                 # NestJS backend (modular monolith)
│   ├── src/
│   │   ├── modules/
│   │   │   ├── auth/       # Login / JWT / current user
│   │   │   ├── users/      # Users/agents endpoints
│   │   │   ├── tickets/    # Tickets, status, assignment, policy
│   │   │   ├── messages/   # Ticket messages (public/internal)
│   │   │   └── history/    # Ticket history
│   │   ├── common/         # Guards, decorators, shared utilities
│   │   ├── config/         # App config
│   │   └── prisma/         # Prisma 8 contract, db client, seed
│   ├── migrations/         # Prisma migration files
│   └── prisma.config.ts    # Prisma 8 CLI config
└── docker-compose.yml      # Local PostgreSQL
```

## Tech Stack

- **Frontend:** React, TypeScript, Vite, React Router
- **Backend:** NestJS, TypeScript
- **Database:** PostgreSQL
- **ORM:** Prisma 8 (contract-based workflow)

## Prerequisites

- Node.js (v22+ recommended)
- npm
- Docker + Docker Compose

## 1. Start the Database

From the project root:

```bash
docker compose up -d
```

This starts PostgreSQL on `localhost:5434`:

- DB: `ticketmono_db`
- User: `ticketmono`
- Password: `ticketmono`

## 2. Backend Setup (`server/`)

```bash
cd server
npm install
```

Create `server/.env` (or copy from `.env.example`) and set:

```env
DATABASE_URL="postgresql://ticketmono:ticketmono@localhost:5434/ticketmono_db"
JWT_SECRET="change-me"
PORT=3000
```

### Prisma (Prisma 8 workflow)

This project uses the Prisma 8 contract workflow (not `prisma migrate dev`).

```bash
# generate contract artifacts (if needed)
npx prisma contract emit

# apply migrations
npx prisma db migrate
```

### Seed demo users

```bash
npx -y tsx src/prisma/seed.ts
```

Demo accounts:

- Client: `client@ticketmono.dev` / `Password@123`
- Support: `support@ticketmono.dev` / `Password@123`

### Run the backend

```bash
npm run start:dev
```

Backend runs on `http://localhost:3000` (CORS allows `http://localhost:5173`).

## 3. Frontend Setup (`client/`)

```bash
cd client
npm install
npm run dev
```

Frontend runs on `http://localhost:5173`.

## API Overview

### Auth
- `POST /auth/login` — login and receive JWT
- `GET /auth/me` — current authenticated user
- `GET /auth/support-only` — support-only test route

### Users
- `GET /users/agents` — list support agents (support only)

### Tickets
- `POST /tickets` — create a ticket
- `GET /tickets` — list tickets (role-aware)
- `GET /tickets/:id` — get ticket details
- `GET /tickets/:id/history` — ticket history
- `PATCH /tickets/:id/status` — change ticket status (support, with transition rules)
- `PATCH /tickets/:id/assignee` — assign/unassign ticket (support)

### Messages
- `GET /tickets/:ticketId/messages` — list ticket messages
- `POST /tickets/:ticketId/messages` — add a message (support may mark as internal)

## Enums / Values

Use uppercase enum values:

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

- This project uses **Prisma 8**. Do not use Prisma 7 commands like `prisma migrate dev`.
- The server is ESM (`"type": "module"`) and uses `nodenext` module resolution; local TS scripts (like the seed) should be run with `tsx`.
- If you change backend config (e.g. `tsconfig`/`package.json`) while watch mode is running, restart `npm run start:dev`.
