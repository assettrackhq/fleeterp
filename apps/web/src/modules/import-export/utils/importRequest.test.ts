import type { ImportJob } from '@fleeterp/contracts';
import { describe, expect, it } from 'vitest';
import { selectImportJob, supportedImportObject } from './importRequest';

const job = (id: string): ImportJob => ({
  id,
  objectName: 'customers',
  duplicateMode: 'skip',
  status: 'completed',
  totalRows: 1,
  createdCount: 1,
  updatedCount: 0,
  skippedCount: 0,
  failedCount: 0,
  errors: [],
  fileName: 'customers.csv',
  startedAt: '2026-01-01T00:00:00.000Z',
  completedAt: '2026-01-01T00:00:00.000Z',
});

describe('server import request state', () => {
  it('uses batch imports only for supported objects', () => {
    expect(supportedImportObject('customers')).toBe('customers');
    expect(supportedImportObject('assets')).toBe('assets');
    expect(supportedImportObject('sim-cards')).toBe('sim-cards');
    expect(supportedImportObject('devices')).toBeNull();
    expect(supportedImportObject('claims')).toBeNull();
  });

  it('does not let an invalidated query restore the previous job', () => {
    expect(selectImportJob(job('previous'), job('submitted'))).toEqual(
      job('submitted'),
    );
    expect(selectImportJob(job('saved'), job('saved'))).toEqual(job('saved'));
    expect(selectImportJob(undefined, job('submitted'))).toEqual(
      job('submitted'),
    );
  });
});
