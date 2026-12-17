# syntax=docker/dockerfile:1
#
# Match relay image. Build from the repository root:
#   docker build -f apps/relay/Dockerfile -t match-relay .
#
# The build stage installs only what the relay needs (a two-package workspace made on the spot, so
# the rest of the monorepo is not required) and bundles it into one file. The runtime image holds
# that file and nothing else: no node_modules, no sources, no shell tooling beyond the base image.

ARG BUN_VERSION=1.4.3

FROM oven/bun:${BUN_VERSION} AS build
WORKDIR /build
COPY apps/relay/package.json apps/relay/package.json
COPY packages/match-core/package.json packages/match-core/package.json
# The workspace package that the two above list as a dev dependency, so the install resolves.
COPY packages/typescript-config/package.json packages/typescript-config/package.json
# hono and postgres are pinned to exact versions in apps/relay/package.json, so this install is
# repeatable without the monorepo lockfile.
RUN printf '{"name":"relay-build","private":true,"workspaces":["apps/relay","packages/match-core","packages/typescript-config"]}' > package.json \
 && bun install --production
COPY apps/relay/src apps/relay/src
COPY packages/match-core/src packages/match-core/src
RUN bun build apps/relay/src/index.ts --target bun --outfile /out/relay.js

FROM oven/bun:${BUN_VERSION}-slim AS runtime
ENV NODE_ENV=production \
    PORT=8080
ARG RELAY_VERSION=dev
ENV RELAY_VERSION=${RELAY_VERSION}
WORKDIR /app
COPY --from=build /out/relay.js ./relay.js
USER bun
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/healthz').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["bun", "relay.js"]
