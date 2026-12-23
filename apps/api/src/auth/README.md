# Auth

Better Auth server instance, plugin configuration (organization, admin, 2FA), session and permission middleware.

The bundled Caddy/Nginx proxy overwrites `X-Real-IP` with its peer. Trust that header for rate limits, never a client-controlled forwarding header. Redis keeps counters across restarts; browsers run an isolated in-memory demo adapter.

**Modelled on Twenty:** `twenty-server/src/engine/core-modules/auth`
