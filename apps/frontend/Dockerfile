FROM node:20-alpine AS build
WORKDIR /app
ARG VITE_USER_GRAPHQL_URL=http://localhost:4001/graphql
ARG VITE_CHAT_GRAPHQL_HTTP=http://localhost:4002/graphql
ARG VITE_CHAT_GRAPHQL_WS=ws://localhost:4002/graphql
ENV VITE_USER_GRAPHQL_URL=$VITE_USER_GRAPHQL_URL
ENV VITE_CHAT_GRAPHQL_HTTP=$VITE_CHAT_GRAPHQL_HTTP
ENV VITE_CHAT_GRAPHQL_WS=$VITE_CHAT_GRAPHQL_WS
COPY package.json package-lock.json ./
COPY apps/backend/user-service/package.json ./apps/backend/user-service/
COPY apps/backend/chat-service/package.json ./apps/backend/chat-service/
COPY apps/frontend/package.json ./apps/frontend/
RUN npm ci
COPY apps/frontend ./apps/frontend
RUN npm run build -w @chat/frontend

FROM nginx:alpine AS runner
COPY apps/frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/frontend/dist /usr/share/nginx/html
EXPOSE 80
