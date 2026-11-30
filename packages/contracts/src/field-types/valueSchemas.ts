import { z } from 'zod';
import type { FieldType } from './FieldType';

// Composite field values. A field's stored shape is decided here once and
// reused by the form, the API and the database column type.
export const addressValueSchema = z.object({
  line1: z.string().nullable(),
  line2: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  postcode: z.string().nullable(),
  country: z.string().length(2).nullable(),
});

export const currencyValueSchema = z.object({
  // Minor units, so no float ever touches money.
  amountMicros: z.number().int(),
  currencyCode: z.string().length(3),
});

export const fileValueSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  // Always the API route for this attachment. Anything else — an external URL,
  // a `javascript:` link — would be rendered as a link or image source.
  path: z.string().regex(/^\/files\/[0-9a-f-]{36}$/i),
  mimeType: z.string(),
  sizeBytes: z.number().int().nonnegative(),
});

// Luhn-checked 15-digit device identifier.
export const imeiSchema = z
  .string()
  .regex(/^\d{15}$/, 'IMEI must be exactly 15 digits');

export const msisdnSchema = z
  .string()
  .regex(/^\d{7,15}$/, 'Mobile number must be 7-15 digits');

// An ISO 8601 calendar month. Written as text, so it sorts and compares in
// calendar order as it stands.
export const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'A month is written YYYY-MM');

export const FIELD_VALUE_SCHEMAS = {
  TEXT: z.string(),
  LONG_TEXT: z.string(),
  NUMBER: z.number(),
  CURRENCY: currencyValueSchema,
  BOOLEAN: z.boolean(),
  DATE: z.iso.date(),
  DATE_TIME: z.iso.datetime({ offset: true }),
  MONTH: monthSchema,
  SELECT: z.string(),
  MULTI_SELECT: z.array(z.string()),
  EMAIL: z.email(),
  PHONE: msisdnSchema,
  // Rendered as a clickable link, so only web schemes are accepted.
  LINK: z.url({ protocol: /^https?$/ }),
  UUID: z.uuid(),
  IMEI: imeiSchema,
  MSISDN: msisdnSchema,
  RELATION_TO_ONE: z.uuid(),
  RELATION_TO_MANY: z.array(z.uuid()),
  FILES: z.array(fileValueSchema),
  SIGNATURE: fileValueSchema,
  ADDRESS: addressValueSchema,
  JSON: z.unknown(),
} as const satisfies Record<FieldType, z.ZodType>;

export type FieldValue<TFieldType extends FieldType> = z.infer<
  (typeof FIELD_VALUE_SCHEMAS)[TFieldType]
>;

// What an upload returns and what a FILES or SIGNATURE field stores — one
// shape, named, because both sides of the upload now refer to it.
export type FileValue = z.infer<typeof fileValueSchema>;
