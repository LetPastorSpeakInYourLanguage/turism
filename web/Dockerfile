# Build context is the repo root, not `web/` -- the Next build reads the
# canonical design system out of `static/industry/` (see
# `web/scripts/sync-design-system.mjs`), so both trees have to be present.

FROM node:22-alpine AS build
WORKDIR /repo

COPY web/package.json web/package-lock.json* ./web/
RUN cd web && npm ci --no-audit --no-fund

# The design system first: it changes far less often than the app code, so
# a style tweak doesn't invalidate the dependency layer.
COPY static/industry ./static/industry
COPY web ./web

WORKDIR /repo/web
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1

COPY --from=build /repo/web/package.json ./package.json
COPY --from=build /repo/web/node_modules ./node_modules
COPY --from=build /repo/web/.next ./.next
COPY --from=build /repo/web/public ./public

EXPOSE 3000
CMD ["npx", "next", "start", "-p", "3000"]
