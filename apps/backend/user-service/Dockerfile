# Build from monorepo root. npm workspaces require every workspace path to exist before `npm ci`.
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/backend/user-service/package.json ./apps/backend/user-service/
COPY apps/backend/chat-service/package.json ./apps/backend/chat-service/
COPY apps/frontend/package.json ./apps/frontend/
RUN npm ci
COPY apps/backend/user-service ./apps/backend/user-service
RUN npm run build -w @chat/user-service

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY apps/backend/user-service/package.json ./apps/backend/user-service/
COPY apps/backend/chat-service/package.json ./apps/backend/chat-service/
COPY apps/frontend/package.json ./apps/frontend/
RUN npm ci -w @chat/user-service --omit=dev
COPY --from=build /app/apps/backend/user-service/dist ./apps/backend/user-service/dist
WORKDIR /app/apps/backend/user-service
EXPOSE 4001
CMD ["node", "dist/main.js"]
