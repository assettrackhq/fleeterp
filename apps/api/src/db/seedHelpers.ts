/**
 * The mechanics the seed scripts share: a reproducible generator, and the
 * chunking every bulk insert needs.
 *
 * Separate from `seed.ts` because that file runs on import — it is a script,
 * not a module — so nothing can import a helper out of it.
 */

/**
 * Mulberry32. A deterministic generator means two people running `db:seed` get
 * the same demo data, so a screenshot or a bug report is reproducible.
 */
export const createRandom = (seed: number) => {
  let state = seed;

  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const pick = <T>(values: readonly T[], random: () => number): T => {
  const value = values[Math.floor(random() * values.length)];

  if (value === undefined) throw new Error('Empty pick list');

  return value;
};

export const pad = (value: number, width: number): string =>
  value.toString().padStart(width, '0');

// Postgres caps a statement at 65,535 bound parameters; chunking keeps the row
// count independent of the column count.
const CHUNK_SIZE = 500;

export const insertInChunks = async <T>(
  rows: T[],
  insert: (chunk: T[]) => Promise<unknown>,
): Promise<void> => {
  for (let start = 0; start < rows.length; start += CHUNK_SIZE) {
    await insert(rows.slice(start, start + CHUNK_SIZE));
  }
};

/** Money on the wire and in the database is micros, never a float. */
export const money = (amount: number) => ({
  amountMicros: Math.round(amount * 1_000_000),
  currencyCode: 'PGK',
});
