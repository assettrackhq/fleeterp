import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';

import { OBJECT_TABLES, type ObjectTableName } from '#/metadata/objectRegistry';
import { SEED_OBJECTS } from './catalogue';

/**
 * Which tables are big enough that a search has to be indexed.
 *
 * `ilike '%term%'` cannot use a btree index, so an unindexed search reads the
 * whole table: at the audited volumes that is about 20,000 assets and 16,000 SIMs on
 * every keystroke. Below a few thousand rows a scan is cheaper than a GIN
 * index and its write cost, which is why the catalogues are not here, and nor
 * are the sales documents: 1,283 quotations and 1,741 invoices in the audit.
 */
const TRIGRAM_TABLES = ['asset', 'sim_card', 'job_form'] as const;

const TABLE_NAMES = Object.keys(OBJECT_TABLES) as ObjectTableName[];

const snakeCase = (value: string): string =>
  value.replaceAll(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);

// Drizzle leaves `name` unset on an index it will name itself at generation
// time; the trigram ones are named explicitly, which is what this reads.
const trigramIndexesOf = (tableName: ObjectTableName): string[] =>
  getTableConfig(OBJECT_TABLES[tableName])
    .indexes.map((index) => index.config.name)
    .filter((name): name is string => name?.endsWith('_trgm') === true);

const searchableIndexNamesOf = (tableName: string): string[] =>
  (SEED_OBJECTS.find((seed) => seed.tableName === tableName)?.fields ?? [])
    .filter((field) => field.isSearchable === true)
    .map((field) => `${tableName}_${snakeCase(field.name)}_trgm`);

/**
 * `isSearchable` is a metadata row and a trigram index is a migration, so the
 * two can drift: marking a column searchable would silently turn every search
 * on that table back into a sequential scan. This is the check that says so.
 *
 * A table opts in by declaring any trigram index at all; from then on every
 * searchable column needs one, because a search is an `or` across all of them
 * and one unindexed branch is enough to scan the table.
 */
describe('search indexes', () => {
  const indexed = TABLE_NAMES.filter(
    (tableName) => trigramIndexesOf(tableName).length > 0,
  );

  it('indexes the tables too big to scan', () => {
    expect(indexed).toEqual(expect.arrayContaining([...TRIGRAM_TABLES]));
  });

  it.each(indexed)('covers every searchable column on %s', (tableName) => {
    expect(trigramIndexesOf(tableName)).toEqual(
      expect.arrayContaining(searchableIndexNamesOf(tableName)),
    );
  });

  // The other half of the same drift: an index kept after the column stopped
  // being searched costs every write and answers nothing.
  it.each(TABLE_NAMES)(
    'indexes nothing it does not search on %s',
    (tableName) => {
      expect(searchableIndexNamesOf(tableName)).toEqual(
        expect.arrayContaining(trigramIndexesOf(tableName)),
      );
    },
  );
});
