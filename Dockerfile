# --- build -------------------------------------------------------------------
FROM node:22-slim AS build
WORKDIR /src
COPY package.json package-lock.json tsconfig.base.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY client/package.json client/
COPY slides/package.json slides/
RUN npm ci
COPY shared shared
COPY server server
COPY client client
COPY slides slides
# Empaqueta el servidor con esbuild (sin dependencias en tiempo de ejecución), compila el cliente con Vite
# y genera las diapositivas como un único HTML.
RUN npm run build

# --- run ---------------------------------------------------------------------
FROM gcr.io/distroless/nodejs22-debian12:nonroot
WORKDIR /app
COPY --from=build /src/server/dist/server.js /app/server.js
# La raíz es el deck de la charla; la demo (la página de asistente) se sirve en /demo/.
COPY --from=build /src/slides/dist/index.html /app/web/index.html
COPY --from=build /src/client/dist /app/web/demo
ENV NODE_ENV=production \
    PORT=8080 \
    STATIC_DIR=/app/web
EXPOSE 8080
USER nonroot
# La imagen base ya tiene `node` como entrypoint.
CMD ["server.js"]
