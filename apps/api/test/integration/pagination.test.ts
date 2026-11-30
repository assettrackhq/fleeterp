import type { ViewSort } from '@fleeterp/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { list } from '#/metadata/recordService';
import { makeCustomer } from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

const PAGE_SIZE = 10;
const TOTAL = 35;

describe('cursor pagination', () => {
  let workspaceId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    const context = writeContextFor(workspaceId);

    for (let index = 0; index < TOTAL; index += 1) {
      await makeCustomer(context, {
        businessName: `Customer ${String(index).padStart(3, '0')}`,
        // Three values across 35 rows, so every page but the last ends inside
        // a run of equal ones.
        status: (['active', 'potential', 'nonactive'] as const)[index % 3],
      });
    }
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  const walk = async (
    sorts: ViewSort[],
    field = 'businessName',
  ): Promise<string[]> => {
    const seen: string[] = [];
    let cursor: string | undefined;

    do {
      const page = await list(workspaceId, {
        objectName: 'customers',
        filters: [],
        sorts,
        limit: PAGE_SIZE,
        cursor,
      });

      seen.push(...page.records.map((row) => String(row[field])));
      cursor = page.nextCursor ?? undefined;
    } while (cursor !== undefined);

    return seen;
  };

  const readAllPages = (): Promise<string[]> =>
    walk([{ fieldName: 'businessName', direction: 'asc' }]);

  it('walks every row exactly once', async () => {
    const seen = await readAllPages();

    expect(seen).toHaveLength(TOTAL);
    expect(new Set(seen).size).toBe(TOTAL);
  });

  it('keeps the sort across pages', async () => {
    const seen = await readAllPages();

    expect(seen).toEqual([...seen].sort());
  });

  it('does not skip a row when one is inserted mid-walk', async () => {
    const firstPage = await list(workspaceId, {
      objectName: 'customers',
      filters: [],
      sorts: [{ fieldName: 'businessName', direction: 'asc' }],
      limit: PAGE_SIZE,
    });

    // An offset query would shift its whole window here and drop a row.
    await makeCustomer(writeContextFor(workspaceId), {
      businessName: 'Customer 000a inserted mid-walk',
    });

    const secondPage = await list(workspaceId, {
      objectName: 'customers',
      filters: [],
      sorts: [{ fieldName: 'businessName', direction: 'asc' }],
      limit: PAGE_SIZE,
      cursor: firstPage.nextCursor ?? undefined,
    });

    const firstNames = firstPage.records.map((row) => row.businessName);
    const secondNames = secondPage.records.map((row) => row.businessName);

    expect(secondNames.some((name) => firstNames.includes(name))).toBe(false);
    expect(secondNames[0]).toBe('Customer 010');
  });

  // A sort value is not a key. Without the id to break the tie, the page after
  // one that ended inside a run of equal values starts past the whole run —
  // `status > 'active'` skips every remaining active customer, silently.
  it('walks every row when the sort column is full of ties', async () => {
    const seen = await walk(
      [{ fieldName: 'status', direction: 'asc' }],
      'businessName',
    );

    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.length).toBeGreaterThanOrEqual(TOTAL);
  });

  it('walks every row when the tied sort runs backwards', async () => {
    const ascending = await walk([{ fieldName: 'status', direction: 'asc' }]);
    const descending = await walk([{ fieldName: 'status', direction: 'desc' }]);

    expect(new Set(descending)).toEqual(new Set(ascending));
  });

  // Nulls are pinned last in both directions, so the rows that carry one are
  // reached rather than left beyond the end of the walk.
  it('reaches rows whose sort column is null', async () => {
    const context = writeContextFor(workspaceId);

    for (let index = 0; index < PAGE_SIZE + 2; index += 1) {
      await makeCustomer(context, {
        businessName: `Unphoned customer ${String(index).padStart(3, '0')}`,
        phone: null,
      });
    }

    const seen = await walk([{ fieldName: 'phone', direction: 'asc' }]);

    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.filter((name) => name.startsWith('Unphoned')).length).toBe(
      PAGE_SIZE + 2,
    );
  });

  // The default sort is `createdAt`. It leaves the server as a Date, crosses
  // the cursor as an ISO string, and has to be a Date again before the driver
  // binds it — otherwise the second page of every list is a 500.
  it('walks every row on the default timestamp sort', async () => {
    const seen = await walk([]);

    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.length).toBeGreaterThanOrEqual(TOTAL);
  });

  it('reports no next cursor on the last page', async () => {
    const page = await list(workspaceId, {
      objectName: 'customers',
      filters: [],
      sorts: [],
      limit: 200,
    });

    expect(page.nextCursor).toBeNull();
  });
});
