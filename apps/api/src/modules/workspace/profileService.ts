import {
  EMAIL_ACCOUNT_TYPE_LABELS,
  type EmailAccount,
  type EmailAccountType,
  type EmailAccountUpsert,
  type WorkspaceProfile,
  type WorkspaceProfileUpdate,
  workspaceProfileSchema,
} from '@fleeterp/contracts';
import { ORPCError } from '@orpc/server';
import { and, asc, eq, sql } from 'drizzle-orm';

import { db } from '#/db/client';
import { organization } from '#/db/schema/auth';
import {
  workspaceEmailAccount,
  workspaceProfile,
} from '#/db/schema/workspaceProfile';
import { encryptSecret } from '#/lib/crypto';

import { loadCompanyLogo } from './companyLogo';

type Row = typeof workspaceProfile.$inferSelect;

// A workspace exists as soon as Better Auth creates the organization; its
// profile row is written the first time someone saves the form. Reading one
// that does not exist yet is the normal case, not an error — and nothing
// defaults to a country, so the billing fields read empty until the company
// chooses them.
const DEFAULTS = {
  address: null,
  address2: null,
  website: null,
  contactNo: null,
  gstNo: null,
  csEmail: null,
  currencyCode: '',
  locale: '',
  timeZone: '',
  taxName: '',
  taxRate: 0,
  isTaxInclusive: false,
  logoPath: null,
} as const;

// Formatting locale for a workspace that has not chosen one yet. Formatting
// needs a valid tag; this is never stored as the company's own choice.
const FORMATTING_FALLBACK_LOCALE = 'en-US';

const toProfile = (
  name: string,
  slug: string,
  row: Row | undefined,
): WorkspaceProfile => ({
  name,
  slug,
  address: row?.address ?? DEFAULTS.address,
  address2: row?.address2 ?? DEFAULTS.address2,
  website: row?.website ?? DEFAULTS.website,
  contactNo: row?.contactNo ?? DEFAULTS.contactNo,
  gstNo: row?.gstNo ?? DEFAULTS.gstNo,
  csEmail: row?.csEmail ?? DEFAULTS.csEmail,
  currencyCode: row?.currencyCode ?? DEFAULTS.currencyCode,
  locale: row?.locale ?? DEFAULTS.locale,
  timeZone: row?.timeZone ?? DEFAULTS.timeZone,
  taxName: row?.taxName ?? DEFAULTS.taxName,
  taxRate: (row?.taxRateBps ?? DEFAULTS.taxRate) / 100,
  isTaxInclusive: row?.isTaxInclusive ?? DEFAULTS.isTaxInclusive,
  // URL values from earlier releases are inert: saving the form clears them.
  logoPath: workspaceProfileSchema.shape.logoPath
    .catch(null)
    .parse(row?.logoUrl ?? DEFAULTS.logoPath),
});

const requireOrganization = async (workspaceId: string) => {
  const [row] = await db
    .select({ name: organization.name, slug: organization.slug })
    .from(organization)
    .where(eq(organization.id, workspaceId))
    .limit(1);

  if (row === undefined) {
    throw new ORPCError('NOT_FOUND', { message: 'Workspace not found' });
  }

  return row;
};

const selectProfile = async (workspaceId: string): Promise<Row | undefined> => {
  const [row] = await db
    .select()
    .from(workspaceProfile)
    .where(eq(workspaceProfile.workspaceId, workspaceId))
    .limit(1);

  return row;
};

/** The locale the workspace's documents and files are written in. */
export const workspaceLocale = async (workspaceId: string): Promise<string> => {
  const locale = (await selectProfile(workspaceId))?.locale ?? '';

  return locale === '' ? FORMATTING_FALLBACK_LOCALE : locale;
};

export const getProfile = async (
  workspaceId: string,
): Promise<WorkspaceProfile> => {
  const [org, row] = await Promise.all([
    requireOrganization(workspaceId),
    selectProfile(workspaceId),
  ]);

  return toProfile(org.name, org.slug, row);
};

export const updateProfile = async (
  workspaceId: string,
  userId: string,
  input: WorkspaceProfileUpdate,
): Promise<WorkspaceProfile> => {
  const { name, logoPath, taxRate, ...profile } = input;
  const taxRateBps = Math.round(taxRate * 100);

  const current =
    logoPath === null || logoPath === undefined
      ? undefined
      : await selectProfile(workspaceId);

  if (
    logoPath !== null &&
    logoPath !== undefined &&
    logoPath !== current?.logoUrl &&
    (await loadCompanyLogo(workspaceId, logoPath)) === null
  ) {
    throw new ORPCError('BAD_REQUEST', {
      message: 'Upload a PNG or JPEG logo from this workspace',
    });
  }

  const values = {
    ...profile,
    taxRateBps,
    ...(logoPath === undefined ? {} : { logoUrl: logoPath }),
  };

  // The display name stays where Better Auth put it, so the organization
  // switcher and this form never disagree about what the workspace is called.
  await db
    .update(organization)
    .set({ name })
    .where(eq(organization.id, workspaceId));

  const [row] = await db
    .insert(workspaceProfile)
    .values({ ...values, workspaceId, createdBy: userId, updatedBy: userId })
    .onConflictDoUpdate({
      target: workspaceProfile.workspaceId,
      set: { ...values, updatedBy: userId },
    })
    .returning();

  const org = await requireOrganization(workspaceId);

  return toProfile(org.name, org.slug, row);
};

const toEmailAccount = (
  row: typeof workspaceEmailAccount.$inferSelect,
): EmailAccount => ({
  type: row.type,
  email: row.email,
  replyTo: row.replyTo,
  username: row.username,
  host: row.host,
  port: row.port,
  encryption: row.encryption,
  // The one thing said about the password is whether there is one.
  hasPassword: row.passwordCipher !== null,
  updatedAt: row.updatedAt.toISOString(),
});

export const listEmailAccounts = async (
  workspaceId: string,
): Promise<EmailAccount[]> => {
  const rows = await db
    .select()
    .from(workspaceEmailAccount)
    .where(eq(workspaceEmailAccount.workspaceId, workspaceId))
    .orderBy(asc(workspaceEmailAccount.type));

  return rows.map(toEmailAccount);
};

/**
 * Refuses a message there is no account to send it from, before it is queued.
 * Queued anyway, it would fail in the worker minutes later, and the person who
 * pressed "E-mail" would have been told it was on its way.
 */
export const requireEmailAccount = async (
  workspaceId: string,
  type: EmailAccountType,
): Promise<void> => {
  const [row] = await db
    .select({ id: workspaceEmailAccount.id })
    .from(workspaceEmailAccount)
    .where(
      and(
        eq(workspaceEmailAccount.workspaceId, workspaceId),
        eq(workspaceEmailAccount.type, type),
      ),
    )
    .limit(1);

  if (row === undefined) {
    throw new ORPCError('PRECONDITION_FAILED', {
      message: `The "${EMAIL_ACCOUNT_TYPE_LABELS[type]}" e-mail account is not set up yet. An administrator adds it under Settings → Outbound e-mail.`,
    });
  }
};

export const upsertEmailAccount = async (
  workspaceId: string,
  userId: string,
  input: EmailAccountUpsert,
): Promise<EmailAccount> => {
  const { password, ...account } = input;

  // undefined means "leave whatever is stored"; null means "clear it". Only an
  // actual string is encrypted, and only on its way in.
  const cipher =
    password === undefined
      ? undefined
      : password === null
        ? null
        : encryptSecret(password);

  const [row] = await db
    .insert(workspaceEmailAccount)
    .values({
      ...account,
      workspaceId,
      passwordCipher: cipher ?? null,
      createdBy: userId,
      updatedBy: userId,
    })
    .onConflictDoUpdate({
      target: [workspaceEmailAccount.workspaceId, workspaceEmailAccount.type],
      set: {
        ...account,
        // A kept password stays only while it would go to the same server as
        // the same user. Otherwise anyone who may edit the account could point
        // it at a host they run and receive the stored password at the next
        // send.
        passwordCipher:
          cipher === undefined
            ? sql`case when ${workspaceEmailAccount.host} = excluded.host
                and ${workspaceEmailAccount.port} = excluded.port
                and ${workspaceEmailAccount.username} is not distinct from excluded.username
                then ${workspaceEmailAccount.passwordCipher} else null end`
            : cipher,
        updatedBy: userId,
      },
    })
    .returning();

  if (row === undefined) {
    throw new ORPCError('INTERNAL_SERVER_ERROR', {
      message: 'The e-mail account could not be saved',
    });
  }

  return toEmailAccount(row);
};

export const removeEmailAccount = async (
  workspaceId: string,
  type: EmailAccountUpsert['type'],
): Promise<void> => {
  await db
    .delete(workspaceEmailAccount)
    .where(
      and(
        eq(workspaceEmailAccount.workspaceId, workspaceId),
        eq(workspaceEmailAccount.type, type),
      ),
    );
};
