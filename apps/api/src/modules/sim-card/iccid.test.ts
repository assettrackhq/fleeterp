import { describe, expect, it } from 'vitest';

import { batchEndNumber, expandBatch, luhnCheckDigit } from './iccid';

describe('ICCID derivation', () => {
  // The two ICCIDs the audit quotes, split into body and check digit.
  it.each([
    ['896750310007152215', '7'],
    ['896750310007148226', '1'],
  ])('checksums %s with %s', (body, expected) => {
    expect(luhnCheckDigit(body)).toBe(expected);
  });
});

describe('batch expansion', () => {
  const observed = {
    prefix: 'P',
    startNumber: '1007152215',
    quantity: 300,
    iccidPrefix: '89675031',
  };

  // The audited batch: prefix P, start 1007152215, qty 300, end P1007152514.
  it('ends where the audited batch ends', () => {
    expect(batchEndNumber(observed)).toBe('P1007152514');
  });

  it('produces one numbered SIM per unit', () => {
    const sims = expandBatch(observed);

    expect(sims).toHaveLength(300);
    expect(sims[0]).toMatchObject({ sequence: 1, serialNumber: 'P1007152215' });
    expect(sims.at(-1)?.serialNumber).toBe('P1007152514');
  });

  it('keeps the width a short start number was written with', () => {
    const sims = expandBatch({
      prefix: 'X',
      startNumber: '0000009',
      quantity: 2,
      iccidPrefix: '89675031',
    });

    expect(sims.map((sim) => sim.serialNumber)).toEqual([
      'X0000009',
      'X0000010',
    ]);
  });

  it('gives every ICCID a valid checksum', () => {
    for (const sim of expandBatch({ ...observed, quantity: 5 })) {
      const body = sim.iccid.slice(0, -1);

      expect(sim.iccid.at(-1)).toBe(luhnCheckDigit(body));
    }
  });
});
