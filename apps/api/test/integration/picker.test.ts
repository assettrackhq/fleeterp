import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { picker } from '#/metadata/recordPicker';
import {
  makeCustomer,
  makeDivision,
  makeProvider,
  makeSimType,
} from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

describe('picker', () => {
  let workspaceId: string;
  let context: ReturnType<typeof writeContextFor>;
  let customerA: string;
  let customerB: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    context = writeContextFor(workspaceId);

    const first = await makeCustomer(context, { businessName: 'Alpha Ltd' });
    const second = await makeCustomer(context, { businessName: 'Beta Ltd' });

    customerA = String(first.id);
    customerB = String(second.id);

    await makeDivision(context, { name: 'Alpha Depot', customerId: customerA });
    await makeDivision(context, { name: 'Alpha Yard', customerId: customerA });
    await makeDivision(context, { name: 'Beta Marine', customerId: customerB });
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  it('offers every row when no scope is given', async () => {
    const page = await picker(workspaceId, {
      objectName: 'customer-divisions',
      selectedIds: [],
      limit: 50,
    });

    expect(page.options).toHaveLength(3);
  });

  it('offers only the parent"s rows when scoped', async () => {
    const page = await picker(workspaceId, {
      objectName: 'customer-divisions',
      selectedIds: [],
      limit: 50,
      scope: { fieldName: 'customerId', value: customerA },
    });

    expect(page.options.map((option) => option.label).sort()).toEqual([
      'Alpha Depot',
      'Alpha Yard',
    ]);
  });

  it('returns nothing for a parent that has none', async () => {
    const childless = await makeCustomer(context, {
      businessName: 'Childless Ltd',
    });

    const page = await picker(workspaceId, {
      objectName: 'customer-divisions',
      selectedIds: [],
      limit: 50,
      scope: { fieldName: 'customerId', value: String(childless.id) },
    });

    expect(page.options).toEqual([]);
  });

  it('scopes SIM types by their provider', async () => {
    const digicel = await makeProvider(context, { name: 'Digicel' });
    const vodafone = await makeProvider(context, { name: 'Vodafone' });

    await makeSimType(context, {
      name: '50MB Tracking',
      providerId: String(digicel.id),
    });
    await makeSimType(context, {
      name: 'V Tracking SIM',
      providerId: String(vodafone.id),
    });

    const page = await picker(workspaceId, {
      objectName: 'sim-card-types',
      selectedIds: [],
      limit: 50,
      scope: { fieldName: 'providerId', value: String(vodafone.id) },
    });

    expect(page.options.map((option) => option.label)).toEqual([
      'V Tracking SIM',
    ]);
  });

  it('refuses a scope on a field the object does not have', async () => {
    await expect(
      picker(workspaceId, {
        objectName: 'customer-divisions',
        selectedIds: [],
        limit: 50,
        scope: { fieldName: 'passwordHash', value: 'anything' },
      }),
    ).rejects.toThrow(/unknown field/i);
  });

  it('carries an id, a label and a hint — and nothing else', async () => {
    const page = await picker(workspaceId, {
      objectName: 'customers',
      selectedIds: [],
      limit: 5,
    });

    for (const option of page.options) {
      expect(Object.keys(option).sort()).toEqual(['hint', 'id', 'label']);
    }
  });

  it('resolves a selected id that falls outside the search', async () => {
    const page = await picker(workspaceId, {
      objectName: 'customers',
      search: 'Beta',
      selectedIds: [customerA],
      limit: 5,
    });

    expect(page.options.map((option) => option.id)).toContain(customerA);
  });

  it('searches the record number as well as the label', async () => {
    const page = await picker(workspaceId, {
      objectName: 'customers',
      search: 'TP-C',
      selectedIds: [],
      limit: 50,
    });

    expect(page.options.length).toBeGreaterThan(0);
  });
});
