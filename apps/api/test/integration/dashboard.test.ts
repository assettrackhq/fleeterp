import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { db } from '#/db/client';
import { organization } from '#/db/schema/auth';
import { fieldMetadata } from '#/db/schema/metadata';
import { seedCatalogue } from '#/db/seedCatalogue';
import { getObject } from '#/metadata/metadataService';
import { getDashboard } from '#/modules/dashboard/dashboardService';
import { createMember } from '#/modules/member/memberService';
import { resolvePermissions } from '#/modules/role/resolvePermissions';
import {
  makeAsset,
  makeAssetName,
  makeCustomer,
  makeJobForm,
} from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

const thisMonth = new Date().toISOString().slice(0, 7);
const everything = () => true;

describe('dashboard', () => {
  let workspaceId: string;
  let bigCustomerId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    const context = writeContextFor(workspaceId);

    const [assetName, big, small] = await Promise.all([
      makeAssetName(context, { name: 'Atrack AL300' }),
      makeCustomer(context, { businessName: 'Coral Sea Logistics Ltd' }),
      makeCustomer(context, {
        businessName: 'Western Haulage Ltd',
        status: 'potential',
      }),
    ]);

    bigCustomerId = String(big.id);

    for (const index of [0, 1, 2]) {
      await makeAsset(context, {
        assetNameId: String(assetName.id),
        customerId: bigCustomerId,
        vehicleRefName: `Fleet ${String(index)}`,
        status: index === 2 ? 'disposed' : 'installed',
        installedAt: `${thisMonth}-05`,
      });
    }

    await makeAsset(context, {
      assetNameId: String(assetName.id),
      customerId: String(small.id),
      vehicleRefName: 'Single unit',
      // No install date: it must not land in a month, and must not throw.
    });

    await makeJobForm(context, { customerId: bigCustomerId });
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  it('counts the four populations an operations day starts with', async () => {
    const { breakdowns } = await getDashboard(workspaceId, everything);

    expect(breakdowns.map((entry) => entry.objectName)).toEqual([
      'customers',
      'assets',
      'job-forms',
      'sim-cards',
    ]);
    expect(breakdowns[1]).toMatchObject({ label: 'Assets', total: 4 });
  });

  it('counts by status, with the status field’s own labels', async () => {
    const { breakdowns } = await getDashboard(workspaceId, everything);
    const assets = breakdowns.find((entry) => entry.objectName === 'assets');

    expect(assets?.statuses.find((row) => row.value === 'installed')).toEqual({
      value: 'installed',
      label: 'Installed',
      tone: 'active',
      count: 3,
    });
    // A status nobody is in is still a column: an empty one is information.
    expect(assets?.statuses.find((row) => row.value === 'lost')?.count).toBe(0);
  });

  it('draws a full year of months, including the empty ones', async () => {
    const { installsByMonth } = await getDashboard(workspaceId, everything);

    expect(installsByMonth).toHaveLength(12);
    expect(installsByMonth.at(-1)).toEqual({ month: thisMonth, count: 3 });
    expect(installsByMonth.at(0)?.count).toBe(0);
    expect(
      installsByMonth.every((row) => /^\d{4}-\d{2}$/.test(row.month)),
    ).toBe(true);
  });

  it('ranks customers by the size of their fleet', async () => {
    const { topCustomers } = await getDashboard(workspaceId, everything);

    expect(topCustomers[0]).toEqual({
      id: bigCustomerId,
      name: 'Coral Sea Logistics Ltd',
      assetCount: 3,
    });
    expect(topCustomers[1]?.assetCount).toBe(1);
  });

  it('names the records in the activity feed', async () => {
    const { recentActivity } = await getDashboard(workspaceId, everything);
    const jobFormActivity = recentActivity.find(
      (entry) => entry.objectLabel === 'Job form',
    );

    expect(recentActivity.length).toBeGreaterThan(0);
    expect(jobFormActivity?.action).toBe('created');
    expect(
      recentActivity.some((entry) => entry.recordLabel === 'Fleet 0'),
    ).toBe(true);
  });

  // A technician reads job forms and assets, not the customer list: the
  // dashboard must not hand them the customers through the side door.
  it('leaves out what the caller may not read', async () => {
    const { breakdowns, topCustomers, recentActivity } = await getDashboard(
      workspaceId,
      (objectName) => objectName !== 'customers',
    );

    expect(breakdowns.map((entry) => entry.objectName)).not.toContain(
      'customers',
    );
    expect(topCustomers).toEqual([]);
    expect(recentActivity.length).toBeGreaterThan(0);
    expect(
      recentActivity.every((entry) => entry.objectName !== 'customers'),
    ).toBe(true);
  });

  it('shows another workspace nothing', async () => {
    const otherWorkspaceId = await createTestWorkspace();
    const { breakdowns, topCustomers, recentActivity } = await getDashboard(
      otherWorkspaceId,
      everything,
    );

    expect(breakdowns.every((entry) => entry.total === 0)).toBe(true);
    expect(topCustomers).toEqual([]);
    expect(recentActivity).toEqual([]);

    await dropTestWorkspace(otherWorkspaceId);
  });

  it('hides operational aggregates from a technician without a job', async () => {
    const temporaryWorkspace = await createTestWorkspace();
    const userEmail = `dashboard-tech-${crypto.randomUUID()}@example.test`;
    try {
      await db.insert(organization).values({
        id: temporaryWorkspace,
        name: 'Field dashboard',
        slug: userEmail,
      });
      const person = await createMember(temporaryWorkspace, {
        name: 'Field dashboard',
        email: userEmail,
        password: 'irreversible-test-secret',
        roleKeys: ['technician'],
      });
      const fieldContext = writeContextFor(temporaryWorkspace, [
        ...(await resolvePermissions(temporaryWorkspace, ['technician'])),
      ]);
      fieldContext.userId = person.userId;
      const result = await getDashboard(
        temporaryWorkspace,
        everything,
        fieldContext,
      );
      expect(result.breakdowns).toEqual([
        expect.objectContaining({ objectName: 'job-forms', total: 0 }),
      ]);
      expect(result.topCustomers).toEqual([]);
      expect(result.installsByMonth).toEqual([]);
      expect(result.recentActivity).toEqual([]);
    } finally {
      await dropTestWorkspace(temporaryWorkspace);
      await db
        .delete(organization)
        .where(eq(organization.id, temporaryWorkspace));
    }
  });

  it('adds a shipped field without resetting customisations', async () => {
    const jobObject = await getObject(workspaceId, 'job-forms');
    const notesId = jobObject.fields.find(
      (field) => field.name === 'notes',
    )?.id;
    const photosId = jobObject.fields.find(
      (field) => field.name === 'photos',
    )?.id;
    expect(notesId).toBeDefined();
    expect(photosId).toBeDefined();
    if (notesId === undefined || photosId === undefined) return;
    await db
      .update(fieldMetadata)
      .set({ description: 'Workspace wording' })
      .where(eq(fieldMetadata.id, notesId));
    await db.delete(fieldMetadata).where(eq(fieldMetadata.id, photosId));
    await seedCatalogue(workspaceId);
    const upgraded = await getObject(workspaceId, 'job-forms');
    expect(
      upgraded.fields.find((field) => field.name === 'notes')?.description,
    ).toBe('Workspace wording');
    expect(upgraded.fields.find((field) => field.name === 'photos')?.type).toBe(
      'FILES',
    );
  });
});
