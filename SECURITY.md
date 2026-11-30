# Security policy

## Reporting a vulnerability

Please do not open a public issue for a security problem.

Report it privately through GitHub: the repository's **Security** tab →
**Report a vulnerability**. Include what you found, how to reproduce it, and
the version or commit you tested against.

You should get an acknowledgement within five working days. Once the problem
is confirmed, a fix is prepared in a private fork and released before the
details are published; you will be credited in the release notes unless you
ask not to be.

## Supported versions

Only the latest release on `main` receives security fixes.

## Scope

In scope: the API (`apps/api`), the web client (`apps/web`), the shared
contracts, and the Docker images and configuration in this repository.

Out of scope: deployments you run yourself (their TLS, network exposure,
secrets and backups are yours to secure), and the public demo, which runs
entirely in the browser on synthetic data.

## Deploying safely

- Generate `BETTER_AUTH_SECRET` and `CREDENTIALS_ENCRYPTION_KEY` (see
  `.env.example`) with `openssl rand -hex 32`, and never reuse the example
  values.
- Serve the API and the web client over HTTPS only.
- The root `docker-compose.yml` is for development. To run in production,
  use `docker/compose.yaml` ([docker/README.md](docker/README.md)), which
  publishes no port for Postgres or Redis. Never expose either to a network.
