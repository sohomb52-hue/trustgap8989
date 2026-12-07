FROM node:22-alpine AS builder

WORKDIR /workspace
COPY frontend/package.json ./frontend/package.json
COPY packages/trustgap-embed ./packages/trustgap-embed
WORKDIR /workspace/frontend
RUN npm install
COPY frontend ./
RUN npm run build

FROM nginx:1.27-alpine AS runtime
COPY --from=builder /workspace/frontend/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
