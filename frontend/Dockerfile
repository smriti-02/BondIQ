FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/engine/package.json packages/engine/
COPY backend/package.json backend/
COPY frontend/package.json frontend/

RUN npm ci

COPY packages/engine/ packages/engine/
COPY frontend/ frontend/

RUN npm run build --workspace=@bondiq/engine && npm run build --workspace=@bondiq/frontend

FROM nginx:1.27-alpine AS runner
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/frontend/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
