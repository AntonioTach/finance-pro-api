# Production image of the API (multi-stage).
#   docker build -t finance-pro-api .
#   docker run --env-file .env -p 3000:3000 finance-pro-api
# On start it applies pending migrations (`start:prod`), then runs dist/main.

# ── 1. Build: full dependencies + compile ────────────────────────────────
FROM node:22-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build \
 && npm prune --omit=dev

# ── 2. Runtime: only what production needs, as a non-root user ───────────
FROM node:22-alpine AS runtime
WORKDIR /app

COPY --from=build --chown=node:node /app/package*.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
# sequelize-cli (migrations at startup) reads these at runtime:
COPY --from=build --chown=node:node /app/.sequelizerc ./
COPY --from=build --chown=node:node /app/src/migrations ./src/migrations
COPY --from=build --chown=node:node /app/src/core/config/database.config.cjs ./src/core/config/database.config.cjs

USER node
EXPOSE 3000

CMD ["npm", "run", "start:prod"]
