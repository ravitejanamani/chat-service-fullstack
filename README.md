# Real-time chat system (mono-repo)

TypeScript mono-repo matching the brief: **`apps/backend`** holds two NestJS services (**User Service**, **Chat Service**), **`apps/frontend`** is React (Apollo + GraphQL), and **Docker Compose** runs **two instances of each** backend service plus Postgres.

## Prerequisites

- **Node.js** 20+
- **Docker Desktop** (or Docker Engine + Compose) running locally
- **npm** (if `~/.npm` is root-owned and installs fail, use a project cache: `npm install --cache ./.npm-cache`)
- **Git** (initialize the repo locally if needed: `git init`)

Root scripts: `npm run verify:docker` prints Docker/Compose versions; `npm run verify:postgres` starts Postgres and runs `pg_isready` (requires Docker running).

## Verify Docker, PostgreSQL, and GraphQL

With Docker running:

```bash
docker --version
docker compose version
docker compose up -d postgres
docker compose ps
docker compose exec postgres pg_isready -U app
```

PostgreSQL listens on `localhost:5432` and creates databases `user_service` and `chat_service` (see `docker/postgres/init.sql`).

After the Node services are up (see below), smoke-test GraphQL:

```bash
curl -s http://localhost:4001/graphql -H 'Content-Type: application/json' \
  -d '{"query":"{ __typename }"}'
curl -s http://localhost:4002/graphql -H 'Content-Type: application/json' \
  -d '{"query":"{ __typename }"}'
```

## How to run locally (recommended dev flow)

**1. Start Postgres**

```bash
docker compose up -d postgres
```

**2. Install dependencies (from repo root)**

```bash
npm install --cache ./.npm-cache
```

**3. Start backends** (two terminals; defaults match `docker-compose` DB URLs)

```bash
npm run start:dev -w @chat/user-service
npm run start:dev -w @chat/chat-service
```

**4. Start frontend**

```bash
npm run dev -w @chat/frontend
```

Open `http://localhost:5173`: create a user, create a chat, **join** the chat with that user, then send messages. Subscriptions receive new messages in order (`createdAt`, then `id`).

**Environment**

- User service: `PORT` (default `4001`), `DATABASE_URL` (default `postgresql://app:app@localhost:5432/user_service`), `TYPEORM_SYNCHRONIZE` (set `false` in Compose)
- Chat service: `PORT` (default `4002`), `DATABASE_URL`, `USER_SERVICE_URL` (default `http://localhost:4001/graphql`), `TYPEORM_SYNCHRONIZE`
- Frontend: `VITE_USER_GRAPHQL_URL`, `VITE_CHAT_GRAPHQL_HTTP`, `VITE_CHAT_GRAPHQL_WS` (defaults target `localhost:4001` / `4002`)

## Run everything in Docker (multiple instances)

Builds use the root `package-lock.json` and workspace packages.

```bash
docker compose up --build
```

- User API: `http://localhost:4001/graphql` and `http://localhost:4011/graphql` (second instance)
- Chat API (HTTP + WS): `http://localhost:4002/graphql`, `ws://localhost:4002/graphql` (and `4012` for the second instance)
- Frontend (static): `http://localhost:5173`

Point the browser at one chat instance for HTTP + WebSocket consistently; PostgreSQL **LISTEN/NOTIFY** still propagates new messages to every chat replica so subscribers stay in sync across instances.

## Architecture and design choices

| Piece | Role |
|--------|------|
| **User Service** | Owns `user_service` DB; GraphQL `createUser`, `user`, `users`. |
| **Chat Service** | Owns `chat_service` DB; chats, membership, messages; validates users by calling User Service GraphQL. |
| **Real-time** | GraphQL subscriptions (`graphql-ws`). Cross-instance fan-out uses **Postgres `NOTIFY`** (no Redis) so all replicas publish to their local `PubSub`. |
| **Frontend** | Two Apollo clients: HTTP to User Service; split HTTP/WS to Chat Service for queries/mutations vs subscriptions. |

- **Local `npm run start:dev`**: TypeORM `synchronize` stays **on** (default), so tables are created automatically.
- **Docker Compose**: `TYPEORM_SYNCHRONIZE=false` on all backend replicas so they do not race on startup; tables come from `docker/postgres/init.sql` (runs only on a **new** Postgres volume).

If you previously started the stack with sync enabled and see schema errors, reset the DB volume once: `docker compose down -v` then `docker compose up --build`.

## Testing approach

- **E2E (chat)**: `apps/backend/chat-service/test/chat-flow.e2e-spec.ts` — create chat → join → send several messages → assert `chatMessages` order. Requires Postgres with `chat_service` (e.g. `docker compose up -d postgres`).

```bash
docker compose up -d postgres
cd apps/backend/chat-service && DATABASE_URL=postgresql://app:app@127.0.0.1:5432/chat_service npx jest --config ./test/jest-e2e.json --runInBand
```

Or from repo root: `npm run test:e2e` (same requirement).

- **Recommended extensions**: unit tests for services, contract tests between services, Playwright/Cypress against the UI.

## Trade-offs / limitations

- **`NOTIFY` payload size** is limited (~8KB); very large message bodies would need another channel (e.g. notify with id only, load from DB).
- **User Service availability**: join/send paths validate users remotely; if User Service is down, chat mutations that require validation will fail.
- **Schema files**: `schema.gql` is generated under each app’s `src/` at runtime and is gitignored.

## Repo layout

```
apps/
  backend/
    user-service/   # NestJS + GraphQL (run 2 replicas in Compose)
    chat-service/   # NestJS + GraphQL + subscriptions (2 replicas)
  frontend/         # Vite + React + Apollo
docker/
  postgres/init.sql
docker-compose.yml
package.json        # npm workspaces
```
