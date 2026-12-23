<p align="center">
  <a href="https://fleeterp.app"><img src="apps/web/public/favicon.svg" width="80" height="80" alt="FleetERP logo"></a>
</p>

<h1 align="center">FleetERP</h1>

<p align="center">
  <strong>Open-source ERP for GPS tracking and telematics companies.</strong><br>
  Customers, installed trackers, SIM cards, installation jobs and subscription billing in one self-hosted app.
</p>

<p align="center">
  <a href="https://github.com/assettrackhq/fleeterp/actions/workflows/ci.yml"><img src="https://github.com/assettrackhq/fleeterp/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-blue" alt="License: AGPL-3.0"></a>
  <a href="docker/README.md"><img src="https://img.shields.io/badge/self--hosted-Docker%20Compose-2496ED?logo=docker&logoColor=white" alt="Self-hosted with Docker Compose"></a>
  <a href="https://demo.fleeterp.app"><img src="https://img.shields.io/badge/demo-live-brightgreen" alt="Live demo"></a>
  <a href="https://github.com/assettrackhq/fleeterp/stargazers"><img src="https://img.shields.io/github/stars/assettrackhq/fleeterp?style=flat" alt="GitHub stars"></a>
</p>

<p align="center">
  <a href="https://demo.fleeterp.app"><strong>Live demo</strong></a> ·
  <a href="docker/README.md"><strong>Self-hosting guide</strong></a> ·
  <a href="CONTRIBUTING.md"><strong>Contributing</strong></a> ·
  <a href="CHANGELOG.md"><strong>Changelog</strong></a> ·
  <a href="https://github.com/assettrackhq/fleeterp/issues/new/choose"><strong>Report a bug</strong></a>
</p>

<p align="center">
  <img src=".github/media/fleeterp-tour.gif" alt="A tour of FleetERP: the dashboard, the customer list, a customer record, the assets list, an invoice and the receivables aging report" width="900">
</p>

FleetERP is a free, open-source ERP and billing system for companies that
sell, install and service GPS trackers. Customers, installed devices, SIM
cards, installation job forms, quotations, invoices and monthly subscription
billing live in one self-hosted application, next to your Wialon, Navixy or
Traccar. It is licensed under the AGPL-3.0 and runs on a single server with
2 GB of RAM through Docker Compose.

The tour above is also available as an [MP4 video](.github/media/fleeterp-tour.mp4).
The [live demo](https://demo.fleeterp.app) runs entirely in your browser on
made-up data, so nothing you change there is saved on a server.

## Contents

- [Who it is for](#who-it-is-for)
- [Features](#features)
- [Quick start](#quick-start)
- [How it compares](#how-it-compares)
- [What it does not do](#what-it-does-not-do)
- [FAQ](#faq)
- [Tech stack](#tech-stack)
- [Contributing](#contributing)
- [Support](#support)
- [License](#license)

## Who it is for

Tracker resellers, telematics service providers and vehicle tracking
installers. A tracking platform such as Wialon, Navixy or Traccar shows where
the vehicles are. FleetERP runs the business around them: which customer has
which device in which vehicle, which SIM card is in it and whether it is
active, what the installation cost, and what the customer owes this month.

FleetERP does not track vehicles itself. You keep your tracking platform and
use FleetERP next to it.

## Features

**Operations**

- **Customers** with divisions and contacts, and the full history of each.
- **Assets**: every installed device, the vehicle it is in, and its status
  (Active, Nonactive, Idle, Damage, Lost, Disposed).
- **SIM cards**, with activation, deactivation and receive registers, so you
  know which cards are in stock, which are in a device and which are paying.
- **Job forms** for installations and service visits. Completing one updates
  the asset it was for, and a billable job form becomes an invoice in one step.

**Sales and billing**

- **Sales**: products priced per customer level, quotations, invoices, credit
  notes and payments.
- **Recurring billing**: contracts set a customer's prices, and subscriptions
  are invoiced by a nightly billing run.
- **PDF documents** for quotations, invoices, credit notes and job forms,
  e-mailed to the customer through your own SMTP account.
- **Reports**: SIM cards on assets, asset audit (standard and detail),
  receivables aging, overdue invoices and sales by month. Each is gated by a
  permission and exports to Excel or CSV.

**Platform**

- **Lists that stay fast on large tables**: virtualised scrolling, keyset
  pagination, and filters and sorts kept in the URL, so every view is a link
  you can share. CSV import with the columns mapped by hand.
- **Dashboard**, per-member notifications, an activity log and attachments on
  every record, and a command menu on `⌘K`.
- **Multi-tenant workspaces** with roles that grant access object by object,
  plus named capabilities. SMTP passwords are encrypted at rest.
- **Light and dark themes**, and a web client that works on a phone.

## Quick start

**Try it in the browser:** <https://demo.fleeterp.app>.

For day-to-day operation, follow the
[daily workflow for integrators](docs/daily-workflow.md): stock, installation
jobs, invoices and recurring subscriptions.

**Run it on your server** with Docker Compose. You need Docker, 2 GB of RAM
to run it (about 4 GB while the images build the first time) and 10 GB of
disk:

```bash
git clone https://github.com/assettrackhq/fleeterp.git
cd fleeterp/docker
cp .env.example .env
for k in POSTGRES_PASSWORD BETTER_AUTH_SECRET CREDENTIALS_ENCRYPTION_KEY; do sed -i.bak "s|^$k=.*|$k=$(openssl rand -hex 32)|" .env; done; rm .env.bak
docker compose up -d --build
```

Then create the first administrator and open <http://localhost:8080>:

```bash
docker compose run --rm -e ADMIN_EMAIL=you@example.com -e ADMIN_PASSWORD='a long password' -e WORKSPACE_NAME='Your Company' api dist/bootstrap.mjs
```

The [self-hosting guide](docker/README.md) covers the rest: HTTPS with your
own domain, upgrades, nightly backups, restoring onto a new server, and
troubleshooting.

**Work on the code:** [CONTRIBUTING.md](CONTRIBUTING.md) sets up the
development environment in a few commands.

## How it compares

Checked against each vendor's public site in November 2026.

| Product  | What it is                       | License                                    | Self-hosted                  | Live GPS tracking | Invoices and recurring billing     | Installation jobs and SIM registers  |
| -------- | -------------------------------- | ------------------------------------------ | ---------------------------- | ----------------- | ---------------------------------- | ------------------------------------ |
| FleetERP | ERP for tracking companies       | AGPL-3.0                                   | Yes                          | No                | Yes                                | Yes                                  |
| Wialon   | GPS tracking platform            | Proprietary                                | Yes, as Wialon Local         | Yes               | Billing of platform accounts only  | No SIM stock or installation quoting |
| Navixy   | GPS tracking platform            | Proprietary                                | Yes, licensed On-Premise     | Yes               | Billing of platform accounts only  | No                                   |
| GPSWOX   | GPS tracking platform            | Proprietary                                | Yes, with a server licence   | Yes               | Billing of platform users only     | No                                   |
| Traccar  | GPS tracking server              | Apache-2.0                                 | Yes                          | Yes               | No                                 | No                                   |
| Odoo     | General-purpose ERP              | LGPL-3.0 Community, proprietary Enterprise | Yes                          | No                | Yes (subscriptions in Enterprise)  | Not built in                         |
| ERPNext  | General-purpose ERP              | GPL-3.0                                    | Yes                          | No                | Yes                                | Not built in                         |

The tracking platforms bill your customers for access to the platform. They do
not quote an installation, schedule the job, or keep stock of SIM cards. The
general-purpose ERPs invoice well, but a device in a vehicle with a SIM card
in it is not one of their records: you build that yourself. FleetERP starts
from those records.

## What it does not do

- **No live tracking, maps or device protocols.** Use a tracking platform for
  that. There is no integration with one yet, so devices are entered or
  imported from CSV.
- **No online card payments.** Payments are recorded against invoices; there
  is no payment gateway.
- **No accounting ledger.** There is no general ledger, tax return or bank
  reconciliation. Export invoices and payments to your accounting package.
- **English only**, and one currency per workspace.
- **No mobile app for technicians.** The web client works on a phone, but job
  forms are not built for offline use.

If one of these blocks you, [open an issue](https://github.com/assettrackhq/fleeterp/issues/new/choose).
It shapes what gets built next.

## FAQ

<details>
<summary><strong>What software do GPS tracking installation companies use to manage customers, devices and SIM cards?</strong></summary>

Most use two systems: a tracking platform (Wialon, Navixy, GPSWOX, Traccar)
for the live data, and a spreadsheet or a general accounting package for
customers, stock and invoices. FleetERP replaces the second one with records
made for this business: assets, SIM cards and job forms linked to customers
and invoices.

</details>

<details>
<summary><strong>Is there an open-source billing system for GPS tracking companies?</strong></summary>

FleetERP is one. It is AGPL-3.0, self-hosted, and bills subscriptions in a
nightly run. General open-source billing tools such as Lago or Kill Bill
bill usage well, but they know nothing about devices, vehicles or SIM cards.

</details>

<details>
<summary><strong>How do I bill GPS tracking customers every month?</strong></summary>

Give each customer a contract with their prices and a subscription per
service. The worker runs billing every night at 02:00 server time and raises
the invoices that are due. Each invoice can then be e-mailed as a PDF. The
result of every run arrives as a notification.

</details>

<details>
<summary><strong>How do I manage SIM cards for thousands of trackers?</strong></summary>

Each SIM card is a record with its serial number, ICCID, MSISDN, provider,
status (Blank, Active or Deactivate) and the asset it sits in. Activations,
deactivations and deliveries from the network are registers of their own, so
you can tell who switched a card on and when. The "SIM cards on assets"
report shows which active cards are in which device.

</details>

<details>
<summary><strong>Can an installation job card become an invoice?</strong></summary>

Yes. When a billable job form is completed, everyone allowed to invoice is
notified, and one action creates the invoice from it. Completing the form
also updates the asset record, so the device history stays current.

</details>

<details>
<summary><strong>Is FleetERP an alternative to Wialon or Navixy?</strong></summary>

Not to their tracking. It replaces the spreadsheets and accounting tools that
tracking companies use next to Wialon or Navixy, and their account billing
when you want to invoice your own customers on your own terms.

</details>

<details>
<summary><strong>Is there an open-source alternative to Traccar with billing and customer management?</strong></summary>

Traccar is an excellent open-source tracking server, but it has no customers,
invoices or stock. Run FleetERP next to Traccar: both are open source and
both are self-hosted.

</details>

<details>
<summary><strong>Odoo or ERPNext for a GPS tracking business?</strong></summary>

Both are capable general-purpose ERPs. Choose one of them if you need
accounting, payroll or warehouse management more than tracking-specific
records, and budget for building the device, SIM and installation records
yourself. Choose FleetERP if those records are the core of your business.

</details>

<details>
<summary><strong>What does FleetERP cost?</strong></summary>

Nothing. It is free software under the AGPL-3.0, and the only cost is the
server you run it on. A small company fits on a virtual machine with 2 GB of
RAM; give it 4 GB if it also builds the images.

</details>

<details>
<summary><strong>Where is my data stored?</strong></summary>

On your server, in Postgres. FleetERP sends nothing to its authors. The only
outgoing connections are the e-mails you send through your own SMTP account
and, if you choose S3 for attachments, your bucket.

</details>

<details>
<summary><strong>What does the AGPL mean for my company?</strong></summary>

Using FleetERP, including modifying it for internal use, puts no obligation on
you. If you change it and let people outside your company use the changed
version over a network, you must offer them its source code.

</details>

## Tech stack

FleetERP is a TypeScript monorepo: React 19 on the client, Hono and oRPC on
the server, Postgres 17 for data and Redis 8 for the job queues.

| Workspace            | What it holds                                                   |
| -------------------- | --------------------------------------------------------------- |
| `apps/web`           | Vite, React 19, TanStack Router, Query and Table, Tailwind 4    |
| `apps/api`           | Hono, oRPC, Drizzle and Postgres, Better Auth, BullMQ worker    |
| `packages/contracts` | the zod schemas the client and the server both compile against  |
| `packages/shared`    | pure helpers used by both                                       |
| `packages/config`    | the shared tsconfig base                                        |

The engine is generic. One table component, one record page and one route
pair serve customers, assets, job forms, SIM cards and every lookup behind
them. What an object is (its fields, the columns a list opens with, where it
appears in the menu) is metadata in Postgres, seeded from
`apps/api/src/db/catalogue.ts`. A new object is a row, not a screen.

Each technology choice and the reason for it is written up in
[stack/](stack/README.md).

## Contributing

Bug reports, fixes and features are welcome. [CONTRIBUTING.md](CONTRIBUTING.md)
covers the development setup, the five rules every change must keep, and what
a pull request needs to be merged. Good first steps:

- Try the [demo](https://demo.fleeterp.app) and [report what breaks](https://github.com/assettrackhq/fleeterp/issues/new/choose).
- Tell us in an issue which tracking platform you use. It decides which
  integration comes first.
- Pick an open [issue](https://github.com/assettrackhq/fleeterp/issues) and
  say you are on it.

## Support

- **Bugs and feature requests:** [GitHub issues](https://github.com/assettrackhq/fleeterp/issues).
- **Security vulnerabilities:** privately, as described in [SECURITY.md](SECURITY.md).
- **Self-hosting questions:** read [docker/README.md](docker/README.md) first,
  then open an issue.

If FleetERP is useful to you, a star helps other tracking companies find it.

## License

FleetERP is free software under the [GNU Affero General Public License v3.0
only](LICENSE).
