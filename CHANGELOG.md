# Changelog

Notable changes to FleetERP. Each release is tagged `vX.Y.Z` in git.
Migrations run on upgrade by themselves (`docker/README.md#upgrade`). A
release that needs anything more from you says so under **Upgrade notes**.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/). Until 1.0, a
minor version may change behaviour.

## [Unreleased]

### Added

- One-command development setup and CI-equivalent local verification, using
  Node 26, pnpm 12.27.0 and Biome 2.6.10.

## [0.1.0] - 2026-11-30

The first public release.

### Added

- Records: customers with divisions and contacts, assets, job forms, SIM cards
  with their activation, deactivation and receive registers, and the
  master-data lookups.
- Sales: products priced per level, quotations, invoices, credit notes and
  payments; contracts and subscriptions billed by a nightly run; a completed
  job form becomes an invoice in one step.
- PDF documents for quotations, invoices, credit notes and job forms, sent to
  the customer by e-mail through the workspace's own SMTP account.
- Six reports: SIM cards on assets, asset audit (standard and detail),
  receivables aging, overdue invoices and sales by month.
- Dashboard, notifications, per-record activity history, attachments, a
  command menu, CSV import, and Excel and CSV export.
- Multi-tenant workspaces with object-level roles and named capabilities.
- Self-hosting with Docker Compose: one-command start, optional HTTPS through
  Caddy, and backup, verify and restore scripts (`docker/`).
- A public demo that runs entirely in the browser on synthetic data:
  <https://demo.fleeterp.app>.

[Unreleased]: https://github.com/assettrackhq/fleeterp/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/assettrackhq/fleeterp/releases/tag/v0.1.0
