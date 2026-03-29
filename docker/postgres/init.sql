-- Runs once on empty data volume. Schema is created here so multiple app replicas
-- do not race on TypeORM synchronize (duplicate pg_type / extension errors).

CREATE DATABASE user_service;
CREATE DATABASE chat_service;
GRANT ALL PRIVILEGES ON DATABASE user_service TO app;
GRANT ALL PRIVILEGES ON DATABASE chat_service TO app;

\connect user_service

-- PG 13+: gen_random_uuid() is built-in (no uuid-ossp), avoids extension races
CREATE TABLE IF NOT EXISTS users (
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "displayName" character varying NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  PRIMARY KEY ("id"),
  UNIQUE ("displayName")
);

\connect chat_service

CREATE TABLE IF NOT EXISTS chats (
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "title" character varying NOT NULL DEFAULT 'General',
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS chat_members (
  "chatId" uuid NOT NULL,
  "userId" uuid NOT NULL,
  "joinedAt" TIMESTAMP NOT NULL DEFAULT now(),
  PRIMARY KEY ("chatId", "userId"),
  FOREIGN KEY ("chatId") REFERENCES chats ("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS messages (
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "chatId" uuid NOT NULL,
  "userId" uuid NOT NULL,
  "body" text NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  PRIMARY KEY ("id"),
  FOREIGN KEY ("chatId") REFERENCES chats ("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "IDX_messages_chatId_createdAt" ON messages ("chatId", "createdAt");
