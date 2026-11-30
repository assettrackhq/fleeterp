import { z } from 'zod';

/**
 * A person's membership of the workspace, as the Members screen shows it.
 *
 * Accounts are made by an administrator, never by self-registration — the
 * legacy *Create User* form, with the role and password on it.
 * Deactivating is per workspace: the account may belong to another one, where
 * it stays active.
 */
export const memberSchema = z.object({
  id: z.string(),
  userId: z.string(),
  name: z.string(),
  email: z.string(),
  roleKeys: z.array(z.string()),
  isActive: z.boolean(),
  joinedAt: z.iso.datetime(),
});

export type Member = z.infer<typeof memberSchema>;

// The legacy form's own minimum.
const password = z.string().min(8).max(128);
const roleKeys = z.array(z.string().min(1)).min(1, 'Pick at least one role');
const name = z.string().trim().min(1).max(120);

export const memberCreateSchema = z.object({
  name,
  email: z.email().trim().toLowerCase(),
  password,
  roleKeys,
});

export type MemberCreate = z.infer<typeof memberCreateSchema>;

export const memberUpdateSchema = z.object({
  memberId: z.string(),
  name,
  roleKeys,
});

export type MemberUpdate = z.infer<typeof memberUpdateSchema>;

export const memberStatusSchema = z.object({
  memberId: z.string(),
  isActive: z.boolean(),
});

export const memberPasswordSchema = z.object({
  memberId: z.string(),
  password,
});
