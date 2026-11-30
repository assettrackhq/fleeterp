import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { create, remove, update } from '#/metadata/recordMutationService';
import { picker } from '#/metadata/recordPicker';
import { getById, list } from '#/metadata/recordService';
import { priceLevelId } from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

describe('records', () => {
  let workspaceId: string;
  let otherWorkspaceId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    otherWorkspaceId = await createTestWorkspace();
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
    await dropTestWorkspace(otherWorkspaceId);
  });

  // Every non-nullable field of the object, which is what the create form
  // sends: the server refuses a partial record rather than inventing values.
  const newCustomer = (businessName: string) => ({
    objectName: 'customers',
    values: {
      businessName,
      status: 'active',
      isReseller: 'no',
      referredBy: 'none',
      paymentTerm: 26,
      gst: true,
    },
  });

  it('generates the record number from the object pattern', async () => {
    const created = await create(
      writeContextFor(workspaceId),
      newCustomer('First Customer Ltd'),
    );

    expect(created.recordNumber).toMatch(/^TP-C\d{6}$/);
  });

  it('numbers the next record after the highest existing one', async () => {
    const first = await create(
      writeContextFor(workspaceId),
      newCustomer('Numbering A'),
    );
    const second = await create(
      writeContextFor(workspaceId),
      newCustomer('Numbering B'),
    );

    const sequence = (record: Record<string, unknown>): number =>
      Number(String(record.recordNumber).replace('TP-C', ''));

    expect(sequence(second)).toBe(sequence(first) + 1);
  });

  it('rejects a value that does not match the field type', async () => {
    const withBadEmail = newCustomer('Bad Email Ltd');

    await expect(
      create(writeContextFor(workspaceId), {
        ...withBadEmail,
        values: { ...withBadEmail.values, email: 'not-an-email' },
      }),
    ).rejects.toThrow(/email/i);
  });

  it('rejects a record that omits a required field', async () => {
    await expect(
      create(writeContextFor(workspaceId), {
        objectName: 'customers',
        values: { city: 'Lae' },
      }),
    ).rejects.toThrow(/required/i);
  });

  it('fills in a field the catalogue gives a default', async () => {
    // Everything but the business name has a default, in metadata and in the
    // column — so this is the whole of a minimal customer.
    const created = await create(writeContextFor(workspaceId), {
      objectName: 'customers',
      values: { businessName: 'Minimal Ltd' },
    });

    expect(created.status).toBe('potential');
    // Stamped by the sales rules rather than the column: a default that is a
    // row cannot be a column default.
    expect(created.priceLevelId).toMatchObject({
      id: await priceLevelId(workspaceId, 'Retail'),
    });
    expect(created.paymentTerm).toBe(26);
    expect(created.gst).toBe(true);
  });

  it('rejects a write to a read-only field', async () => {
    const created = await create(
      writeContextFor(workspaceId),
      newCustomer('Read Only Ltd'),
    );

    await expect(
      update(writeContextFor(workspaceId), {
        objectName: 'customers',
        recordId: String(created.id),
        values: { recordNumber: 'TP-C999999' },
      }),
    ).rejects.toThrow(/read-only/i);
  });

  it('updates only the fields it is given', async () => {
    const created = await create(
      writeContextFor(workspaceId),
      newCustomer('Partial Update Ltd'),
    );

    await update(writeContextFor(workspaceId), {
      objectName: 'customers',
      recordId: String(created.id),
      values: { city: 'Lae' },
    });

    const reloaded = await getById(
      workspaceId,
      'customers',
      String(created.id),
    );

    expect(reloaded.city).toBe('Lae');
    expect(reloaded.businessName).toBe('Partial Update Ltd');
  });

  it('deletes softly — the row survives, the reads do not see it', async () => {
    const created = await create(
      writeContextFor(workspaceId),
      newCustomer('Soft Delete Ltd'),
    );

    const { deletedCount } = await remove(writeContextFor(workspaceId), {
      objectName: 'customers',
      recordIds: [String(created.id)],
    });

    expect(deletedCount).toBe(1);

    await expect(
      getById(workspaceId, 'customers', String(created.id)),
    ).rejects.toThrow(/No Customer with id/);

    const page = await list(workspaceId, {
      objectName: 'customers',
      filters: [],
      sorts: [],
      limit: 200,
    });

    expect(page.records.map((row) => row.id)).not.toContain(created.id);
  });

  it('never returns another workspace"s rows', async () => {
    await create(
      writeContextFor(otherWorkspaceId),
      newCustomer('Other Tenant Ltd'),
    );

    const page = await list(workspaceId, {
      objectName: 'customers',
      filters: [],
      sorts: [],
      limit: 200,
    });

    expect(page.records.map((row) => row.businessName)).not.toContain(
      'Other Tenant Ltd',
    );

    const options = await picker(workspaceId, {
      objectName: 'customers',
      selectedIds: [],
      limit: 50,
    });

    expect(options.options.map((option) => option.label)).not.toContain(
      'Other Tenant Ltd',
    );
  });

  it('numbers concurrent creates without colliding', async () => {
    const created = await Promise.all(
      Array.from({ length: 8 }, (_unused, index) =>
        create(
          writeContextFor(workspaceId),
          newCustomer(`Concurrent ${index} Ltd`),
        ),
      ),
    );

    const numbers = created.map((row) => String(row.recordNumber));

    expect(new Set(numbers).size).toBe(numbers.length);
  });

  it('refuses to read a record that belongs to another workspace', async () => {
    const theirs = await create(
      writeContextFor(otherWorkspaceId),
      newCustomer('Cross Tenant Read Ltd'),
    );

    await expect(
      getById(workspaceId, 'customers', String(theirs.id)),
    ).rejects.toThrow(/No Customer with id/);
  });

  it('refuses to update a record that belongs to another workspace', async () => {
    const theirs = await create(
      writeContextFor(otherWorkspaceId),
      newCustomer('Cross Tenant Write Ltd'),
    );

    await expect(
      update(writeContextFor(workspaceId), {
        objectName: 'customers',
        recordId: String(theirs.id),
        values: { city: 'Nowhere' },
      }),
    ).rejects.toThrow(/No Customer with id/);
  });
});
