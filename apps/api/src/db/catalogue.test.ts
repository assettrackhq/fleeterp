import { FIELD_VALUE_SCHEMAS } from '@fleeterp/contracts';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';

import { OBJECT_TABLES } from '#/metadata/objectRegistry';
import { SEED_OBJECTS } from './catalogue';

/**
 * The catalogue describes tables it does not create, which is the one weakness
 * of the design: a renamed column and a stale metadata row are both valid
 * TypeScript and fail at runtime, on whichever screen happens to read that
 * field first.
 *
 * These assertions are that missing compiler. They run without a database.
 */
const columnsOf = (tableName: string): Record<string, AnyPgColumn> => {
  const table = OBJECT_TABLES[tableName as keyof typeof OBJECT_TABLES];

  return table as unknown as Record<string, AnyPgColumn>;
};

describe('the catalogue', () => {
  it.each(SEED_OBJECTS.map((object) => [object.namePlural, object] as const))(
    '%s is backed by a registered table',
    (_name, object) => {
      expect(Object.keys(OBJECT_TABLES)).toContain(object.tableName);
    },
  );

  it.each(SEED_OBJECTS.map((object) => [object.namePlural, object] as const))(
    'every field of %s maps to a column',
    (_name, object) => {
      const columns = columnsOf(object.tableName);

      for (const field of object.fields) {
        expect(
          Object.keys(columns),
          `${object.namePlural}.${field.name}`,
        ).toContain(field.name);
      }
    },
  );

  it.each(SEED_OBJECTS.map((object) => [object.namePlural, object] as const))(
    '%s names a label identifier and default columns it has',
    (_name, object) => {
      const fieldNames = object.fields.map((field) => field.name);

      expect(fieldNames).toContain(object.labelIdentifierFieldName);

      for (const column of object.defaultColumns) {
        expect(fieldNames, `${object.namePlural} default column`).toContain(
          column,
        );
      }
    },
  );

  it.each(SEED_OBJECTS.map((object) => [object.namePlural, object] as const))(
    'every relation on %s points at an object that exists',
    (_name, object) => {
      const objectNames = SEED_OBJECTS.map((candidate) => candidate.namePlural);

      for (const field of object.fields) {
        if (field.relation === undefined) continue;

        expect(objectNames).toContain(field.relation.targetObjectName);

        const scope = field.relation.scope;

        if (scope === undefined || scope === null) continue;

        // The source is a field of *this* object; the target a field of the
        // object being picked from.
        expect(object.fields.map((item) => item.name)).toContain(
          scope.sourceFieldName,
        );

        const target = SEED_OBJECTS.find(
          (candidate) =>
            candidate.namePlural === field.relation?.targetObjectName,
        );

        expect(target?.fields.map((item) => item.name)).toContain(
          scope.targetFieldName,
        );
      }
    },
  );

  it.each(SEED_OBJECTS.map((object) => [object.namePlural, object] as const))(
    'a required field of %s that the database defaults says so too',
    (_name, object) => {
      const columns = columnsOf(object.tableName);

      for (const field of object.fields) {
        const isWritable = field.isSystem !== true && field.isReadOnly !== true;

        if (!isWritable || field.isNullable !== false) continue;

        const column = columns[field.name];

        // Otherwise the API demands a value the column would have filled in,
        // and every create form carries a field nobody should have to answer.
        if (column?.hasDefault === true && column.default !== undefined) {
          expect(
            field.defaultValue,
            `${object.namePlural}.${field.name} default`,
          ).toEqual(column.default);
        }
      }
    },
  );

  it('gives a SELECT its options and nothing else', () => {
    for (const object of SEED_OBJECTS) {
      for (const field of object.fields) {
        const needsOptions =
          field.type === 'SELECT' || field.type === 'MULTI_SELECT';

        expect(
          field.options !== undefined,
          `${object.namePlural}.${field.name} options`,
        ).toBe(needsOptions);
      }
    }
  });

  it('accepts every default value against its own field type', () => {
    for (const object of SEED_OBJECTS) {
      for (const field of object.fields) {
        if (field.defaultValue === undefined) continue;

        const parsed = FIELD_VALUE_SCHEMAS[field.type].safeParse(
          field.defaultValue,
        );

        expect(
          parsed.success,
          `${object.namePlural}.${field.name} default`,
        ).toBe(true);
      }
    }
  });

  it('gives every object a unique name and record number prefix', () => {
    const names = SEED_OBJECTS.map((object) => object.namePlural);
    const patterns = SEED_OBJECTS.map((object) => object.recordNumberPattern);

    expect(new Set(names).size).toBe(names.length);
    expect(new Set(patterns).size).toBe(patterns.length);
  });
});
