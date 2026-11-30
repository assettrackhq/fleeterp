import { createPasswordAccount } from '#/auth/accounts';
import { auth } from '#/auth/auth';
import { ADMIN_ROLE_KEY } from '#/modules/role/defaultRoles';
import { seedRoles } from '#/modules/role/seedRoles';
import { seedCatalogue } from './seedCatalogue';
import { seedLookups } from './seedLookups';

/**
 * Creates the first administrator and their workspace.
 *
 * Self-registration is disabled by design, and accounts are otherwise made by a
 * workspace administrator — so the very first account has to be made
 * server-side. This is that script, and it is idempotent: run it
 * twice and it reports what already exists instead of duplicating it.
 *
 * Run:
 *   ADMIN_EMAIL=… ADMIN_PASSWORD=… WORKSPACE_NAME='Acme Tracking Ltd' \
 *   pnpm --filter @fleeterp/api db:bootstrap
 */
const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
const workspaceName = process.env.WORKSPACE_NAME ?? 'Acme Tracking Ltd';

if (email === undefined || password === undefined) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD.');
  process.exit(1);
}

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const bootstrap = async () => {
  const ctx = await auth.$context;

  // Reads go through the plain adapter rather than internalAdapter: the
  // internal one threads a request context these scripts do not have.
  const existing = await ctx.adapter.findOne<{ id: string }>({
    model: 'user',
    where: [{ field: 'email', value: email }],
  });

  const user =
    existing ??
    (await createPasswordAccount({
      email,
      name: email.split('@')[0] ?? 'Administrator',
      password,
    }));

  console.log(
    existing === null
      ? `Created user ${email}`
      : `User ${email} already exists`,
  );

  const slug = slugify(workspaceName);

  const workspace =
    (await ctx.adapter.findOne<{ id: string }>({
      model: 'organization',
      where: [{ field: 'slug', value: slug }],
    })) ??
    (await ctx.adapter.create<{ name: string; slug: string }, { id: string }>({
      model: 'organization',
      data: { name: workspaceName, slug },
    }));

  const membership = await ctx.adapter.findOne<{ id: string }>({
    model: 'member',
    where: [
      { field: 'organizationId', value: workspace.id },
      { field: 'userId', value: user.id },
    ],
  });

  if (membership === null) {
    await ctx.adapter.create({
      model: 'member',
      data: {
        organizationId: workspace.id,
        userId: user.id,
        role: ADMIN_ROLE_KEY,
      },
    });
  }

  // Without its roles the administrator above holds a key that grants
  // nothing, and roles name objects; without its price levels and task types
  // no line can be priced and no job form raised — so all of it goes in here,
  // not in the demo seed.
  await seedCatalogue(workspace.id);
  await seedRoles(workspace.id);
  await seedLookups(workspace.id);

  console.log(`Workspace "${workspaceName}" → ${workspace.id}`);
  console.log(
    `\nDemo records, if you want them:\n  WORKSPACE_ID=${workspace.id} pnpm db:seed`,
  );
  process.exit(0);
};

void bootstrap();
