import { sql } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core';

/**
 * Better Auth's own tables.
 *
 * The export names must match Better Auth's model names exactly — the Drizzle
 * adapter looks each model up by key in this schema object — so these are the
 * one place in the codebase where the JS identifier is dictated from outside.
 *
 * Shape verified against `getAuthTables(auth.options)` for better-auth 1.7.4
 * with the organization (teams), admin and twoFactor plugins. Re-run that after
 * a Better Auth upgrade rather than assuming this file is still correct.
 *
 * Ids are text, not uuid: Better Auth generates them itself.
 */
const id = () => text().primaryKey();
const createdAt = () =>
  timestamp({ withTimezone: true }).notNull().default(sql`now()`);
const updatedAt = () =>
  timestamp({ withTimezone: true })
    .notNull()
    .default(sql`now()`)
    .$onUpdate(() => new Date());

export const user = pgTable('user', {
  id: id(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  // admin plugin
  role: text(),
  banned: boolean().default(false),
  banReason: text(),
  banExpires: timestamp({ withTimezone: true }),
  // twoFactor plugin
  twoFactorEnabled: boolean().default(false),
});

export const session = pgTable('session', {
  id: id(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  token: text().notNull().unique(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  ipAddress: text(),
  userAgent: text(),
  userId: text()
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  // The tenant key for the whole application. Every scoped query reads this,
  // and nothing else may set it.
  activeOrganizationId: text(),
  activeTeamId: text(),
  impersonatedBy: text(),
});

export const account = pgTable('account', {
  id: id(),
  accountId: text().notNull(),
  providerId: text().notNull(),
  userId: text()
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text(),
  refreshToken: text(),
  idToken: text(),
  accessTokenExpiresAt: timestamp({ withTimezone: true }),
  refreshTokenExpiresAt: timestamp({ withTimezone: true }),
  scope: text(),
  // Hashed by Better Auth. Never selected into any read schema.
  password: text(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const verification = pgTable('verification', {
  id: id(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// Organization = workspace = tenant.
export const organization = pgTable('organization', {
  id: id(),
  name: text().notNull(),
  slug: text().notNull().unique(),
  logo: text(),
  createdAt: createdAt(),
  metadata: text(),
});

// Teams map onto depots and branches — Port Moresby, Lae, Tabubil.
export const team = pgTable('team', {
  id: id(),
  name: text().notNull(),
  memberCount: integer().notNull().default(0),
  organizationId: text()
    .notNull()
    .references(() => organization.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
  updatedAt: timestamp({ withTimezone: true }),
});

export const teamMember = pgTable('team_member', {
  id: id(),
  teamId: text()
    .notNull()
    .references(() => team.id, { onDelete: 'cascade' }),
  userId: text()
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  membershipKey: text().unique(),
  createdAt: timestamp({ withTimezone: true }),
});

export const member = pgTable(
  'member',
  {
    id: id(),
    organizationId: text()
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    // Comma-separated role keys, resolved to permissions in modules/role.
    role: text().notNull().default('member'),
    createdAt: createdAt(),
    // Declared to Better Auth as an additional field in auth.ts. Set when the
    // workspace deactivates this membership; the account itself is untouched,
    // because it may belong to another workspace too.
    deactivatedAt: timestamp({ withTimezone: true }),
  },
  (table) => [unique().on(table.organizationId, table.userId)],
);

export const invitation = pgTable('invitation', {
  id: id(),
  organizationId: text()
    .notNull()
    .references(() => organization.id, { onDelete: 'cascade' }),
  email: text().notNull(),
  role: text(),
  teamId: text(),
  status: text().notNull().default('pending'),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  createdAt: createdAt(),
  inviterId: text()
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
});

export const twoFactor = pgTable('two_factor', {
  id: id(),
  secret: text().notNull(),
  backupCodes: text().notNull(),
  userId: text()
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  verified: boolean().default(false),
  failedVerificationCount: integer().default(0),
  lockedUntil: timestamp({ withTimezone: true }),
});
