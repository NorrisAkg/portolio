# syntax=docker/dockerfile:1.7

# ─── Stage 1: Base with pnpm ─────────────────────────────────
FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@latest --activate
WORKDIR /app

# ─── Stage 2: Dependencies & Build ───────────────────────────
FROM base AS builder
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json ./backend/
COPY shared/ ./shared/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter @portfolio/backend...

COPY backend/ ./backend/
RUN pnpm --filter @portfolio/backend build \
    && pnpm deploy --legacy --filter @portfolio/backend --prod /prod/backend

# ─── Stage 3: Production Runner ──────────────────────────────
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3001

# Install wget for healthcheck (lightweight, already in busybox/alpine)
RUN addgroup -S appgroup && adduser -S appuser -G appgroup \
    && mkdir -p /app/uploads \
    && chown -R appuser:appgroup /app

COPY --from=builder --chown=appuser:appgroup /prod/backend/package.json ./package.json
COPY --from=builder --chown=appuser:appgroup /prod/backend/node_modules ./node_modules
COPY --from=builder --chown=appuser:appgroup /app/backend/dist ./dist
COPY --from=builder --chown=appuser:appgroup /app/backend/prisma ./prisma

USER appuser

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3001/health/ready || exit 1

CMD ["node", "dist/main.js"]
