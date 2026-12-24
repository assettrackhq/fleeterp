import { z } from 'zod';

import { optionalText } from './optionalText';

/**
 * The workspace's own settings — the v2 shape of the legacy "My Company"
 * screen.
 *
 * The one thing to keep in mind while reading this file: **there is no schema
 * here that carries an SMTP password**. That is not an omission to fix later,
 * it is how a stored password is kept from ever reaching a page or a payload. A
 * password can be written (`emailAccountUpsertSchema`) and never
 * read back.
 */

// Whether the runtime knows a zone by this name — the list is the runtime's,
// so a hand-kept enum here would only fall behind it.
const isTimeZone = (value: string): boolean => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });

    return true;
  } catch {
    return false;
  }
};

const companyLogoPathSchema = z
  .string()
  .regex(/^\/files\/[0-9a-f-]{36}$/i)
  .refine((path) => z.uuid().safeParse(path.slice('/files/'.length)).success);

export const workspaceProfileSchema = z.object({
  name: z.string(),
  slug: z.string(),
  address: z.string().nullable(),
  address2: z.string().nullable(),
  website: z.string().nullable(),
  contactNo: z.string().nullable(),
  gstNo: z.string().nullable(),
  csEmail: z.string().nullable(),
  currencyCode: z.string(),
  locale: z.string(),
  timeZone: z.string(),
  // What this company calls its tax and the rate its documents charge by
  // default; `taxRate` is a percentage on the wire, basis points in storage.
  taxName: z.string(),
  taxRate: z.number(),
  isTaxInclusive: z.boolean(),
  logoPath: companyLogoPathSchema.nullable(),
});

export type WorkspaceProfile = z.infer<typeof workspaceProfileSchema>;

export const workspaceProfileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  address: optionalText(200),
  address2: optionalText(200),
  website: optionalText(200),
  contactNo: optionalText(60),
  gstNo: optionalText(60),
  csEmail: optionalText(200).refine(
    (value) => value === null || z.email().safeParse(value).success,
    { message: 'Enter a valid e-mail address' },
  ),
  // ISO 4217 rather than a foreign key to a currency table, which is what the
  // legacy `currency_id` was. Nothing defaults to a country: the company
  // states its own.
  currencyCode: z
    .string()
    .trim()
    .length(3)
    .regex(/^[A-Za-z]{3}$/, 'Use a three-letter ISO 4217 currency code')
    .toUpperCase(),
  locale: z.string().trim().min(2).max(10),
  timeZone: z.string().trim().min(1).max(64).refine(isTimeZone, {
    message: 'Enter an IANA time zone, e.g. Europe/Warsaw',
  }),
  taxName: z.string().trim().min(1).max(40),
  taxRate: z.number().min(0).max(100),
  isTaxInclusive: z.boolean(),
  // Only an uploaded file can become a document logo. The API resolves this
  // path through workspace-scoped storage and never fetches an external URL.
  logoPath: optionalText(500).refine(
    (value) => value === null || companyLogoPathSchema.safeParse(value).success,
    { message: 'Upload a PNG or JPEG company logo' },
  ),
});

export type WorkspaceProfileUpdate = z.infer<
  typeof workspaceProfileUpdateSchema
>;

/**
 * What a printed quotation, invoice or credit note says beyond the document
 * itself: where to pay, the numbered disclaimer, and how long a quote stands.
 * The legacy PDFs print all three.
 */
export const documentSettingsSchema = z.object({
  bankAccountName: z.string().nullable(),
  bankAccountNumber: z.string().nullable(),
  bankName: z.string().nullable(),
  bankBranch: z.string().nullable(),
  bankBsb: z.string().nullable(),
  bankIban: z.string().nullable(),
  bankSwift: z.string().nullable(),
  // One point per line; the print numbers them.
  documentTerms: z.string().nullable(),
  quotationValidityDays: z.number().int(),
});

export type DocumentSettings = z.infer<typeof documentSettingsSchema>;

export const documentSettingsUpdateSchema = z.object({
  bankAccountName: optionalText(120),
  bankAccountNumber: optionalText(60),
  bankName: optionalText(120),
  bankBranch: optionalText(120),
  bankBsb: optionalText(20),
  bankIban: optionalText(60),
  bankSwift: optionalText(20),
  documentTerms: optionalText(4000),
  quotationValidityDays: z.number().int().min(0).max(365),
});

export type DocumentSettingsUpdate = z.infer<
  typeof documentSettingsUpdateSchema
>;

/**
 * One outbound account per message type, exactly as the legacy system has it.
 * Four of these serve modules that are not in v1 scope (quotation, invoice,
 * billing, schedule report) — the type list stays complete anyway, because the
 * account is configured long before the module that sends through it.
 */
export const EMAIL_ACCOUNT_TYPES = [
  'jobForm',
  'quotation',
  'invoice',
  'billing',
  'simActivationRequest',
  'simDeactivationRequest',
  'scheduleReport',
] as const;

export const emailAccountTypeSchema = z.enum(EMAIL_ACCOUNT_TYPES);
export type EmailAccountType = z.infer<typeof emailAccountTypeSchema>;

export const EMAIL_ACCOUNT_TYPE_LABELS: Record<EmailAccountType, string> = {
  jobForm: 'Job form',
  quotation: 'Quotation',
  invoice: 'Invoice',
  billing: 'Billing',
  simActivationRequest: 'SIM activation request',
  simDeactivationRequest: 'SIM deactivation request',
  scheduleReport: 'Scheduled report',
};

export const EMAIL_ENCRYPTIONS = ['tls', 'ssl', 'none'] as const;
export const emailEncryptionSchema = z.enum(EMAIL_ENCRYPTIONS);

/**
 * What a client may read about an account. `hasPassword` is how the UI shows
 * that one is configured without the value existing anywhere outside the
 * database.
 */
export const emailAccountSchema = z.object({
  type: emailAccountTypeSchema,
  email: z.string(),
  replyTo: z.string().nullable(),
  username: z.string().nullable(),
  host: z.string(),
  port: z.number().int(),
  encryption: emailEncryptionSchema,
  hasPassword: z.boolean(),
  updatedAt: z.iso.datetime().nullable(),
});

export type EmailAccount = z.infer<typeof emailAccountSchema>;

export const emailAccountUpsertSchema = z.object({
  type: emailAccountTypeSchema,
  email: z.email(),
  replyTo: optionalText(200).refine(
    (value) => value === null || z.email().safeParse(value).success,
    { message: 'Enter a valid e-mail address' },
  ),
  username: optionalText(200),
  host: z.string().trim().min(1).max(200),
  port: z.number().int().min(1).max(65_535),
  encryption: emailEncryptionSchema,
  // Write-only, and optional on purpose: omitted leaves the stored password as
  // it is, so editing the port does not require re-typing the password. An
  // explicit null clears it.
  password: z.string().min(1).max(500).nullish(),
});

export type EmailAccountUpsert = z.infer<typeof emailAccountUpsertSchema>;
