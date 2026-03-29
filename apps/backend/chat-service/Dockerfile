FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/backend/user-service/package.json ./apps/backend/user-service/
COPY apps/backend/chat-service/package.json ./apps/backend/chat-service/
COPY apps/frontend/package.json ./apps/frontend/
RUN npm ci
COPY apps/backend/chat-service ./apps/backend/chat-service
RUN npm run build -w @chat/chat-service

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY apps/backend/user-service/package.json ./apps/backend/user-service/
COPY apps/backend/chat-service/package.json ./apps/backend/chat-service/
COPY apps/frontend/package.json ./apps/frontend/
RUN npm ci -w @chat/chat-service --omit=dev
COPY --from=build /app/apps/backend/chat-service/dist ./apps/backend/chat-service/dist
WORKDIR /app/apps/backend/chat-service
EXPOSE 4002
CMD ["node", "dist/main.js"]
