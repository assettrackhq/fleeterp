import { parseCsv, serializeCsv } from '@fleeterp/shared';
import { describe, expect, it } from 'vitest';

describe('CSV server import encoding', () => {
  it('round-trips quoted separators, quotes and multiline cells', () => {
    const rows = [
      ['Customer number', 'Business name'],
      ['C-1', 'Pacific, "Trading"\nPort Moresby'],
      ['C-2', 'Administrator'],
    ];
    expect(parseCsv(serializeCsv(rows))).toEqual(rows);
  });

  it('retains empty cells and CRLF line endings', () => {
    expect(parseCsv('number,name\r\nC-1,""\r\nC-2,Acme\r\n')).toEqual([
      ['number', 'name'],
      ['C-1', ''],
      ['C-2', 'Acme'],
    ]);
  });
});
