<p align="center">
  <img src="docs/assets/cover.jpg" alt="FleetERP: the dashboard of a fictional telematics integrator, Harbour Telematics — active customers, installed devices, open job forms, SIM cards in stock, installations by month, the largest fleets and stock by status" width="100%">
</p>

<p align="center">
  <a href="https://github.com/assettrackhq/fleeterp/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/assettrackhq/fleeterp/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="Licence AGPL-3.0-or-later" src="https://img.shields.io/badge/licence-AGPL--3.0--or--later-3077DC?labelColor=141414"></a>
  <img alt="Node 26 or newer" src="https://img.shields.io/badge/node-%E2%89%A5%2026-eeeeee?labelColor=141414">
  <img alt="Self-hosted, single tenant" src="https://img.shields.io/badge/self--hosted-Docker%20Compose-2496ED?labelColor=141414">
  <a href="https://demo.fleeterp.app"><img alt="Live demo" src="https://img.shields.io/badge/demo-live-3cc96a?labelColor=141414"></a>
  <a href="https://github.com/assettrackhq/fleeterp/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/assettrackhq/fleeterp?labelColor=141414"></a>
</p>

<p align="center">
  <a href="https://demo.fleeterp.app">Live demo</a> ·
  <a href="docker/README.md">Self-hosting</a> ·
  <a href="docs/daily-workflow.md">Daily workflow</a> ·
  <a href="CONTRIBUTING.md">Contributing</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="https://github.com/assettrackhq/fleeterp/issues/new/choose">Report a bug</a>
</p>

---

# FleetERP: open-source ERP and billing for GPS tracking companies

FleetERP is an open-source (AGPL-3.0) ERP for companies that sell, install and
service GPS trackers. Customers, installed devices, SIM cards, installation
job forms, quotations, invoices, payments and monthly subscriptions live in one
self-hosted application, next to your Wialon, Navixy or Traccar. It is a
TypeScript monorepo on Postgres 17 and Redis 8 with a web console that works on
a phone; one server with 2 GB of memory runs it through Docker Compose. It does
not track vehicles itself: the tracking platform keeps the maps, FleetERP keeps
the business around them.

The [live demo](https://demo.fleeterp.app) runs entirely in your browser on a
fictional integrator, Harbour Telematics, with made-up data, so nothing you
change there is saved on a server.

<p align="center">
  <img src="docs/assets/screen-dashboard.png" alt="The dashboard of Harbour Telematics: 151 active customers, 563 assets installed, 68 open job forms, 53 SIM cards in stock, the company setup checklist, installations by month and the largest fleets" width="100%">
</p>

## Questions

**What does a GPS tracking installer use FleetERP for?**
It replaces the spreadsheets and accounting tools a tracker reseller keeps
next to the tracking platform: which customer has which device in which
vehicle, which SIM card is in it and whether it is active, what the
installation cost, and what the customer owes this month. Records are linked:
a completed job form updates the asset, and a billable job form becomes an
invoice in one step.

**Is there an open-source billing system for GPS tracking companies?**
FleetERP is one. It is AGPL-3.0, self-hosted, and bills subscriptions in a
nightly run. General open-source billing tools such as Lago or Kill Bill bill
usage well, but they know nothing about devices, vehicles or SIM cards.

**How do I bill GPS tracking customers every month?**
Give each customer a contract with their prices and a subscription per
service. The worker runs billing every night at 02:00 server time and raises
the invoices that are due. Each invoice can then be e-mailed as a PDF, and
overdue invoices get reminder e-mails while the customer's reminder flag is on.
The result of every run arrives as a notification.

**How do I move my customers, devices and SIM cards in from a spreadsheet?**
Import them from CSV on the Customers, Assets and SIM cards screens. The file
is validated before anything is written: unknown columns, bad values, missing
or ambiguous references and duplicate customer numbers, IMEIs or ICCIDs fail
with the CSV row and the original column name. For a row that already exists
you pick skip or update explicitly, and the rows that failed can be downloaded
with an `error` column, corrected and imported again.

**How do I manage SIM cards for thousands of trackers?**
Each SIM card is a record with its serial number, ICCID, MSISDN, provider,
status (Blank, Active or Deactivate) and the asset it sits in. Activations,
deactivations and deliveries from the network are registers of their own, so
you can tell who switched a card on and when. The "SIM cards on assets"
report shows which active cards are in which device.

**Can an installation job card become an invoice?**
Yes. A job form holds the vehicle and tracker fitted, the checklist, photos and
the customer's signature on a phone. When a billable job form is completed,
everyone allowed to invoice is notified, and one action creates the invoice
from it. Completing the form also updates the asset record, so the device
history stays current.

**Is FleetERP an alternative to Wialon or Navixy?**
Not to their tracking. It replaces the spreadsheets and accounting tools that
tracking companies use next to Wialon or Navixy, and their account billing
when you want to invoice your own customers on your own terms.

**Is there an open-source alternative to Traccar with billing and customer management?**
Traccar is an excellent open-source tracking server, but it has no customers,
invoices or stock. Run FleetERP next to Traccar: both are open source and both
are self-hosted.

**Odoo or ERPNext for a GPS tracking business?**
Both are capable general-purpose ERPs. Choose one of them if you need
accounting, payroll or warehouse management more than tracking-specific
records, and budget for building the device, SIM and installation records
yourself. Choose FleetERP if those records are the core of your business.

**What does FleetERP cost?**
Nothing. It is free software under the AGPL-3.0, and the only cost is the
server you run it on. A small company fits on a virtual machine with 2 GB of
RAM; give it 4 GB if it also builds the images.

**Where is my data stored?**
On your server, in Postgres. FleetERP sends nothing to its authors. The only
outgoing connections are the e-mails you send through your own SMTP account
and, if you choose S3 for attachments, your bucket.

**What does the AGPL mean for my company?**
Using FleetERP, including modifying it for internal use, puts no obligation on
you. If you change it and let people outside your company use the changed
version over a network, you must offer them its source code.

## The console

| | |
| --- | --- |
| <img src="docs/assets/screen-customers.png" alt="Customers: active customers by number, business name, contact and e-mail, with status tabs, saved filters, columns, import and export"> | <img src="docs/assets/screen-customer.png" alt="A customer record: contact and address details, tax number, payment terms and reminders, and its linked assets"> |
| <img src="docs/assets/screen-assets.png" alt="Assets: installed trackers with their customer, division, vehicle and install date, filtered by status"> | <img src="docs/assets/screen-asset.png" alt="An asset record: the tracker model and IMEI, the SIM card, the customer and the vehicle it is installed in"> |
| <img src="docs/assets/screen-job-forms.png" alt="Job forms: completed installations, removals and service visits by date, time, customer, technician and task"> | <img src="docs/assets/screen-job-form.png" alt="A completed job form: vehicle and tracker details, the checklist, tracker ML number, job photos and the signature fields"> |
| <img src="docs/assets/screen-invoices.png" alt="Invoices: a list of invoices with their status, customer, dates and totals"> | <img src="docs/assets/screen-invoice.png" alt="An invoice: line totals, tax, balance due and the actions to post, cancel, print or e-mail it"> |
| <img src="docs/assets/screen-report-overdue.png" alt="The overdue invoices report: invoice, customer, due date, days overdue, total, paid and balance"> | <img src="docs/assets/screen-report-sales.png" alt="The sales by month report: invoices, sales excluding tax, tax, total, credited, paid and outstanding per month"> |
| <img src="docs/assets/screen-report-aging.png" alt="The receivables aging report: what customers owe by age of the debt"> | <img src="docs/assets/screen-report-device-stock.png" alt="The device stock report: devices in stock by model and storage location"> |
| <img src="docs/assets/screen-settings.png" alt="Settings: company name, address, tax number, currency, locale, time zone, tax name, default tax rate, inclusive pricing and the company logo"> | |

The same screens in motion, about twenty seconds: [tour GIF](.github/media/fleeterp-tour.gif) · [WebM video](.github/media/fleeterp-tour.webm).

## What it does

**Operations**

- **Customers** with divisions and contacts, and the full history of each.
- **Assets**: every device and where it physically is, in stock at a storage
  location or installed in a vehicle, with its model, IMEI, SIM card, purchase
  date and warranty end date, and its status (In stock, Installed, Under
  repair, Lost, Disposed).
- **SIM cards**, with activation, deactivation and receive registers, so you
  know which cards are in stock, which are in a device and which are paying.
- **Job forms** for installations, removals and service visits. Several
  devices can go on one job; completing it installs or removes each device
  and returns it to its last storage location, and a billable job form
  becomes an invoice in one step. A job can be assigned to several
  technicians, who see only their own work in **My jobs** with the date,
  customer, address and phone to call, tick the checklist and capture photos
  from the phone's camera.

**Sales and billing**

- **Sales**: products priced per customer level, quotations, invoices, credit
  notes and payments. Each workspace sets its own currency, tax name, tax
  rate and whether prices include tax.
- **Recurring billing**: contracts set a customer's prices, and subscriptions
  are invoiced by a nightly billing run. Overdue invoices send reminder
  e-mails while the customer's reminder flag is on.
- **PDF documents** for quotations, invoices, credit notes and job forms,
  printed on your company letterhead with your logo and e-mailed to the
  customer through your own SMTP account.
- **Reports**: SIM cards on assets, device stock by model and location, asset
  audit (standard and detail), receivables aging, overdue invoices and sales
  by month. Each is gated by a permission and exports to Excel or CSV.

**Platform**

- **Lists that stay fast on large tables**: virtualised scrolling, keyset
  pagination, and filters and sorts kept in the URL, so every view is a link
  you can share.
- **CSV import** with columns mapped by hand, validated before writing, and
  failed rows downloadable for correction.
- **Dashboard** with an onboarding checklist that ticks itself off from the
  workspace's own data, per-member notifications, an activity log and
  attachments on every record, and a command menu on `⌘K`.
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

| Product | What it is | License | Self-hosted | Live GPS tracking | Invoices and recurring billing | Installation jobs and SIM registers |
| --- | --- | --- | --- | --- | --- | --- |
| FleetERP | ERP for tracking companies | AGPL-3.0 | Yes | No | Yes | Yes |
| Wialon | GPS tracking platform | Proprietary | Yes, as Wialon Local | Yes | Billing of platform accounts only | No SIM stock or installation quoting |
| Navixy | GPS tracking platform | Proprietary | Yes, licensed On-Premise | Yes | Billing of platform accounts only | No |
| GPSWOX | GPS tracking platform | Proprietary | Yes, with a server licence | Yes | Billing of platform users only | No |
| Traccar | GPS tracking server | Apache-2.0 | Yes | Yes | No | No |
| Odoo | General-purpose ERP | LGPL-3.0 Community, proprietary Enterprise | Yes | No | Yes (subscriptions in Enterprise) | Not built in |
| ERPNext | General-purpose ERP | GPL-3.0 | Yes | No | Yes | Not built in |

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

## Tech stack

FleetERP is a TypeScript monorepo: React 19 on the client, Hono and oRPC on
the server, Postgres 17 for data and Redis 8 for the job queues.

| Workspace | What it holds |
| --- | --- |
| `apps/web` | Vite, React 19, TanStack Router, Query and Table, Tailwind 4 |
| `apps/api` | Hono, oRPC, Drizzle and Postgres, Better Auth, BullMQ worker |
| `packages/contracts` | the zod schemas the client and the server both compile against |
| `packages/shared` | pure helpers used by both |
| `packages/config` | the shared tsconfig base |

The engine is generic. One table component, one record page and one route
pair serve customers, assets, job forms, SIM cards and every lookup behind
them. What an object is (its fields, the columns a list opens with, where it
appears in the menu) is metadata in Postgres, seeded from
`apps/api/src/db/catalogue.ts`. A new object is a row, not a screen.

Each technology choice and the reason for it is written up in
[stack/](stack/README.md).

## Documentation

[docs/daily-workflow.md](docs/daily-workflow.md) is the daily workflow for
integrators, and [docs/agents/factory.md](docs/agents/factory.md) describes
how the repository is laid out for implementation agents.
[stack/](stack/README.md) records the architecture decisions. [CONTRIBUTING.md](CONTRIBUTING.md) says what a
pull request needs; [CHANGELOG.md](CHANGELOG.md) lists what shipped.

## Contributing

Bug reports, fixes and features are welcome. Good first steps:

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
