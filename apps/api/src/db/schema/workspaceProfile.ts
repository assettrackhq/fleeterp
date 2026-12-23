import {
  DEFAULT_PAYMENT_REMINDER_SETTINGS,
  EMAIL_ACCOUNT_TYPES,
  EMAIL_ENCRYPTIONS,
  type PaymentReminderSettings,
} from '@fleeterp/contracts';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

import { auditColumns, tenantColumns } from './_shared';

/**
 * The tenant's own settings. One row per workspace — `name` and `slug` are not
 * here because Better Auth's `organization` table owns them, and two places
 * holding the same name is how they drift apart.
 *
 * The legacy company record also carries `expired_date` (licence expiry) and
 * per-tenant `favicon`/`dark_mode_logo`. Licence expiry is a platform concern
 * rather than something a tenant edits, and the extra branding slots wait for a
 * file store.
 */
export const workspaceProfile = pgTable(
  'workspace_profile',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    address: text(),
    address2: text(),
    website: text(),
    contactNo: text(),
    gstNo: text(),
    csEmail: text(),
    // Chosen by the company when the workspace is set up; nothing defaults to
    // a country. A workspace with these empty refuses to raise documents.
    currencyCode: text().notNull(),
    locale: text().notNull(),
    // An IANA zone: the clock a printed document's times are written on.
    timeZone: text().notNull(),
    // What the company calls its tax (VAT, GST, Sales tax) and the rate its
    // documents charge by default, in basis points (1000 = 10%).
    taxName: text().notNull(),
    taxRateBps: integer().notNull().default(0),
    isTaxInclusive: boolean().notNull().default(false),
    logoUrl: text(),
    // What a printed quotation, invoice or credit note adds to the document:
    // where to pay, the numbered disclaimer, how long a quote stands
    // (modules/workspace/documentSettingsService.ts).
    bankAccountName: text(),
    bankAccountNumber: text(),
    bankName: text(),
    bankBranch: text(),
    bankBsb: text(),
    bankIban: text(),
    bankSwift: text(),
    documentTerms: text(),
    quotationValidityDays: integer().notNull().default(14),
    paymentReminders: jsonb()
      .$type<PaymentReminderSettings>()
      .notNull()
      .default(DEFAULT_PAYMENT_REMINDER_SETTINGS),
    ...auditColumns,
  },
  (table) => [unique().on(table.workspaceId)],
);

/**
 * One outbound SMTP account per message type.
 *
 * `passwordCipher` is AES-256-GCM output, and no read schema in
 * `@fleeterp/contracts` has a field it could be returned in. Encrypting it is
 * the second line of defence; the first is that the API has no shape for it.
 */
export const workspaceEmailAccount = pgTable(
  'workspace_email_account',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    type: text({ enum: EMAIL_ACCOUNT_TYPES }).notNull(),
    email: text().notNull(),
    replyTo: text(),
    username: text(),
    host: text().notNull(),
    port: integer().notNull().default(587),
    encryption: text({ enum: EMAIL_ENCRYPTIONS }).notNull().default('tls'),
    passwordCipher: text(),
    ...auditColumns,
  },
  (table) => [unique().on(table.workspaceId, table.type)],
);
