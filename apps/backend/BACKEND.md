# Backend overview (`apps/backend`)

This document explains **why** the backend is split into two NestJS apps, **how** requests and real-time updates flow, and **what each file** in the source tree is for. Use it when you walk through the design in an interview or review.

---

## 1. What the assignment asked for

The brief requires:

- **Two backend services** (not one monolith): a **User Service** and a **Chat Service**, each with a clear role.
- **Each service** must support **2+ running instances** (horizontal scaling).
- **Stack**: TypeScript, NestJS, GraphQL, PostgreSQL; Docker Compose for local multi-instance runs.
- **Behaviour with many instances**: chat must still work (ordering, live delivery) when several Chat Service processes are up.

This repo implements that as **two separate NestJS applications** under `apps/backend/`:

| Folder            | Service        | Database (`DATABASE_URL`) | Port (default) |
|-------------------|----------------|---------------------------|----------------|
| `user-service/`   | User Service   | `user_service`            | 4001           |
| `chat-service/`   | Chat Service   | `chat_service`            | 4002           |

They are **separate deployable units** (separate Docker images, separate Compose services). The **frontend** talks to **both** GraphQL endpoints.

---

## 2. End-to-end process (mental model)

### 2.1 User lifecycle

1. Client sends GraphQL to **User Service** (e.g. `createUser`, `users`, `user`).
2. **User Service** uses **TypeORM** to read/write the `users` table in the **`user_service`** database.
3. Any **User Service** replica shares the same DB, so created users are visible from any instance.

### 2.2 Chat lifecycle

1. Client creates a chat / joins / sends messages via **Chat Service** GraphQL (HTTP).
2. **Chat Service** persists chats, memberships, and messages in the **`chat_service`** database.
3. Before treating someone as a member, **join** validates the `userId` by calling **User Service** over HTTP (`UserClientService` → `USER_SERVICE_URL`), so user identity stays owned by the User Service.
4. **Real-time**: the client opens a **GraphQL subscription** over **WebSocket** (`graphql-ws`) to Chat Service. When a message is saved, **every** Chat Service instance must be able to push to **its** connected clients.

### 2.3 Why PostgreSQL `LISTEN` / `NOTIFY`?

With **multiple Chat Service instances**, a subscription is handled **only on the instance the browser is connected to**. If user A’s socket is on instance 1 and user B’s message is handled by instance 2, instance 1 would never see the mutation unless something **fans out** events.

**Approach here**: after inserting a row, the code calls **`pg_notify`** with a small JSON payload. **Every** Chat Service process holds a dedicated **`LISTEN`** connection to Postgres. On notification, each instance publishes into its local **GraphQL `PubSub`**, so subscribers on that instance receive the message. **No Redis**—only Postgres, which matches the stated stack and keeps infra small.

**Caveat**: `NOTIFY` payload size is limited (on the order of kilobytes); huge bodies would need a different pattern (e.g. notify with `messageId` only, then load from DB).

### 2.4 Docker / schema and replicas

Compose runs **two User Service** and **two Chat Service** containers. **TypeORM `synchronize`** would make **every** replica try to alter schema at startup and **race** (duplicate types / extensions). So in Compose, **`TYPEORM_SYNCHRONIZE=false`** and tables are created **once** from **`docker/postgres/init.sql`** at first volume init. Local `npm run start:dev` keeps synchronize **on** by default for convenience.

---

## 3. `user-service/` — file by file

Nest CLI and build config (no business logic):

| File | Purpose |
|------|---------|
| `package.json` | Dependencies (`@nestjs/*`, TypeORM, GraphQL, Apollo, `pg`, validation). Workspace name `@chat/user-service`. |
| `tsconfig.json` | TypeScript compiler options; `typeRoots` points at monorepo root `node_modules/@types` so hoisted types resolve in workspaces. |
| `tsconfig.build.json` | Build subset (excludes tests). |
| `nest-cli.json` | Nest CLI `sourceRoot` and build options. |
| `Dockerfile` | Multi-stage image: install workspaces from repo root, build this package, production `node dist/main.js`. |

Runtime entry:

| File | Purpose |
|------|---------|
| `src/main.ts` | Bootstraps Nest, global `ValidationPipe`, CORS, listens on `PORT` (default 4001). |

Application shell:

| File | Purpose |
|------|---------|
| `src/app.module.ts` | Wires **TypeORM** to Postgres (`DATABASE_URL`, `User` entity), **`synchronize`** gated by `TYPEORM_SYNCHRONIZE` (`false` in Docker), **GraphQL** (Apollo, code-first, `autoSchemaFile` under `src/schema.gql` when not using in-memory only), imports `UserModule`. |

User domain (GraphQL + DB):

| File | Purpose |
|------|---------|
| `src/user/user.entity.ts` | TypeORM model: table `users`, UUID `id`, unique `displayName`, `createdAt`. |
| `src/user/user.service.ts` | Business logic: `create`, `findById`, `findAll`; throws `NotFoundException` for missing user. |
| `src/user/user.type.ts` | GraphQL **object type** for `User` in the schema (id, displayName, createdAt). |
| `src/user/create-user.input.ts` | GraphQL **input** + `class-validator` for `createUser`. |
| `src/user/user.resolver.ts` | GraphQL **queries/mutations**: `createUser`, `user`, `users` — delegates to `UserService`. |
| `src/user/user.module.ts` | Registers `TypeOrmModule.forFeature([User])`, `UserService`, `UserResolver`. |

Generated / build output (ignore in reviews unless debugging):

| Path | Purpose |
|------|---------|
| `dist/` | Compiled JS from `nest build`. |
| `src/schema.gql` | Auto-generated GraphQL SDL (often gitignored). |

---

## 4. `chat-service/` — file by file

Config / Docker (same role as in user-service):

| File | Purpose |
|------|---------|
| `package.json` | Extra deps: `graphql-subscriptions`, `graphql-ws`, `ws` for subscriptions; `@types/pg`, `supertest`, etc. Name `@chat/chat-service`. |
| `tsconfig.json`, `tsconfig.build.json`, `nest-cli.json` | Same pattern as user-service. |
| `Dockerfile` | Same monorepo workspace build pattern; exposes 4002. |

Runtime:

| File | Purpose |
|------|---------|
| `src/main.ts` | Same as user-service but default port **4002**. |

Application shell:

| File | Purpose |
|------|---------|
| `src/app.module.ts` | TypeORM for `Chat`, `ChatMember`, `Message`; GraphQL with **`subscriptions: { 'graphql-ws': true }`** for WebSocket subscriptions; imports `ChatModule`. |

Persistence models:

| File | Purpose |
|------|---------|
| `src/chat/chat.entity.ts` | Table `chats`: id, title (default “General”), `createdAt`; relations to members and messages. |
| `src/chat/chat-member.entity.ts` | Table `chat_members`: composite PK (`chatId`, `userId`), `joinedAt`, FK to `chats` (cascade delete). |
| `src/chat/message.entity.ts` | Table `messages`: id, `chatId`, `userId`, `body`, `createdAt`; index on (`chatId`, `createdAt`) for ordered history. |

GraphQL types and inputs:

| File | Purpose |
|------|---------|
| `src/chat/chat.type.ts` | Object type for `Chat`. |
| `src/chat/chat-member.type.ts` | Object type for membership row. |
| `src/chat/message.type.ts` | Object type for `Message` (used in queries, mutations, subscriptions). |
| `src/chat/inputs.ts` | Input types: `CreateChatInput`, `JoinChatInput`, `SendMessageInput` (+ validation). |

Cross-service and multi-instance:

| File | Purpose |
|------|---------|
| `src/chat/user-client.service.ts` | **HTTP POST** to User Service GraphQL (`USER_SERVICE_URL`): runs `user(id)` to ensure `userId` exists before join/send paths rely on it. |
| `src/chat/pg-notify.service.ts` | On startup: opens a **`pg` `Client`**, runs **`LISTEN chat_new_message`**. On each notification, parses JSON and **`PubSub.publish`** to trigger `messageAdded` subscribers. On shutdown, closes the client. Static **`emit`** uses **`pg_notify`** in a short-lived connection after a message insert (see `chat.service.ts`). |

Orchestration:

| File | Purpose |
|------|---------|
| `src/chat/chat.service.ts` | `createChat`, `joinChat` (validates user via `UserClientService`), `assertMember`, `listMessages` (ordered), `sendMessage` (save row then **`PgNotifyService.emit`** so all replicas get the event). |
| `src/chat/chat.resolver.ts` | Mutations: `createChat`, `joinChat`, `sendMessage`; query `chatMessages`; subscription **`messageAdded(chatId)`** with a **filter** so clients only get messages for their chat. Uses `PubSub.asyncIterator`. Contains a short **AI-assisted** comment where noted in code. |
| `src/chat/chat.module.ts` | TypeORM features, `ChatService`, `ChatResolver`, `UserClientService`, `PgNotifyService`, and a **`PubSub`** provider instance shared by resolver and notify service. |

Tests:

| File | Purpose |
|------|---------|
| `test/jest-e2e.json` | Jest config for e2e tests. |
| `test/chat-flow.e2e-spec.ts` | Boots `AppModule`, **mocks** `UserClientService` (fixed UUID), runs GraphQL over HTTP: create chat → join → send several messages → assert `chatMessages` order. Needs real Postgres `chat_service` DB. |

---

## 5. How to explain the approach in one minute

1. **Two services** match the spec: users vs chat/real-time, **two databases** for clear boundaries.
2. **Scaling**: several containers per service; shared Postgres; **no in-memory-only** chat state for history.
3. **Real-time across replicas**: **Postgres `NOTIFY`** + **`LISTEN`** + local **`PubSub`** so every Chat Service instance can deliver to its WebSocket clients.
4. **Integrity**: Chat Service **calls User Service** to validate `userId` instead of duplicating user tables.
5. **Docker**: schema from **init SQL** + **`TYPEORM_SYNCHRONIZE=false`** avoids startup races between replicas.

---

## 6. Environment variables (backends)

| Variable | Where | Role |
|----------|--------|------|
| `PORT` | Both | HTTP listen port. |
| `DATABASE_URL` | Both | Postgres connection string (different DB per service). |
| `TYPEORM_SYNCHRONIZE` | Both | Set to `false` in Compose; omit or leave unset locally for auto schema sync in dev. |
| `USER_SERVICE_URL` | Chat only | Base URL for User Service GraphQL (e.g. `http://user-service-1:4001/graphql` in Compose). |

---

## 7. What you can say about trade-offs

- **Pros of two services**: independent scaling, failure isolation, clear ownership of user vs chat data, demonstrates microservice-style integration.
- **Cons**: more moving parts, cross-service latency/failure on `UserClientService`, two GraphQL endpoints for the frontend.
- **Alternatives you could mention**: API gateway / BFF merging calls; Redis pub/sub instead of `NOTIFY` for very large payloads or higher throughput; proper **migrations** instead of init SQL + synchronize for production.

This matches the code under `apps/backend/` as of this document; if you change behaviour, update this file alongside the README at repo root.
