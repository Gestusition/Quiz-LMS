FROM oven/bun:1.4-alpine AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build && rm -rf node_modules && bun install --frozen-lockfile --production

FROM oven/bun:1.4-alpine
WORKDIR /app
# The tools for backups. They have to be as new as the database.
RUN apk add --no-cache postgresql16-client
ENV NODE_ENV=production UPLOAD_DIR=/data/files BACKUP_DIR=/backups TZ=UTC
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/shared ./shared
COPY --from=build /app/server ./server
COPY --from=build /app/web/dist ./web/dist
RUN mkdir -p /data/files /backups && chown -R bun:bun /data /backups
USER bun
VOLUME /data /backups
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=4s CMD bun -e "const r = await fetch('http://localhost:' + (process.env.PORT || 3000) + '/api/health'); process.exit(r.ok ? 0 : 1)"
CMD ["bun", "server/index.ts"]
