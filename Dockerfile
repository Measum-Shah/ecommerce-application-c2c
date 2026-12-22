# One file, three services: docker build --target api|ai|web .
FROM node:22-slim AS base
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/ai/package.json apps/ai/
COPY apps/web/package.json apps/web/

FROM base AS build
ENV MONGOMS_DISABLE_POSTINSTALL=1
RUN npm ci
COPY . .
RUN npm run build

FROM base AS api
ENV NODE_ENV=production MONGOMS_DISABLE_POSTINSTALL=1
RUN npm ci --omit=dev -w @marketplace/api && mkdir -p /data/uploads && chown -R node /data
COPY apps/api apps/api
ENV UPLOAD_DIR=/data/uploads
USER node
EXPOSE 4000
HEALTHCHECK CMD node -e "fetch('http://localhost:4000/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "apps/api/src/server.ts"]

FROM base AS ai
ENV NODE_ENV=production MODEL_DIR=/models AI_HOST=0.0.0.0
RUN npm ci --omit=dev -w @marketplace/ai && mkdir /models && chown node /models
COPY apps/ai apps/ai
USER node
EXPOSE 4001
CMD ["node", "apps/ai/src/server.ts"]

FROM base AS web
ENV NODE_ENV=production PORT=3000
RUN npm ci --omit=dev -w @marketplace/web
COPY --from=build /app/apps/web/build apps/web/build
WORKDIR /app/apps/web
USER node
EXPOSE 3000
HEALTHCHECK CMD node -e "fetch('http://localhost:3000/login').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "../../node_modules/@react-router/serve/bin.cjs", "build/server/index.js"]
