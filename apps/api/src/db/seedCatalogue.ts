import { and, eq } from 'drizzle-orm';

import { db } from '#/db/client';
import { fieldMetadata, objectMetadata, view } from '#/db/schema/metadata';
import { SEED_OBJECTS, type SeedObject, type SeedView } from './catalogue';

/**
 * A seeded view narrows on its status list, on one explicit clause, or on
 * nothing. The id has to be stable and unique within the view, because the
 * filter bar renders and edits filters by it.
 */
const viewFilters = (seedView: SeedView) => {
  const slug = seedView.name.toLowerCase().replace(/\s+/g, '-');

  return [
    ...(seedView.status === undefined
      ? []
      : [
          {
            id: `status-${slug}`,
            fieldName: 'status',
            operator: 'isAnyOf' as const,
            value: seedView.status,
          },
        ]),
    ...(seedView.filter === undefined
      ? []
      : [{ id: `${seedView.filter.fieldName}-${slug}`, ...seedView.filter }]),
  ];
};

type SeedField = SeedObject['fields'][number];

const fieldRows = (
  workspaceId: string,
  objectId: string,
  fields: SeedField[],
  positions: Map<string, number>,
) =>
  fields.map((field) => ({
    workspaceId,
    objectMetadataId: objectId,
    name: field.name,
    label: field.label,
    type: field.type,
    isNullable: field.isNullable ?? true,
    isSystem: field.isSystem ?? false,
    isReadOnly: field.isReadOnly ?? false,
    isSearchable: field.isSearchable ?? false,
    defaultValue: field.defaultValue ?? null,
    options:
      field.options?.map((option, optionPosition) => ({
        ...option,
        position: optionPosition,
      })) ?? null,
    relation: field.relation ?? null,
    position: positions.get(field.name) ?? 0,
  }));

/**
 * Per object, not per workspace: adding an object to the catalogue has to be a
 * re-run of the seed, or every new module would need a migration of its own.
 */
export const seedCatalogue = async (workspaceId: string): Promise<void> => {
  for (const seedObject of SEED_OBJECTS) {
    const [existing] = await db
      .select({ id: objectMetadata.id })
      .from(objectMetadata)
      .where(
        and(
          eq(objectMetadata.workspaceId, workspaceId),
          eq(objectMetadata.namePlural, seedObject.namePlural),
        ),
      )
      .limit(1);

    if (existing !== undefined) {
      const existingFields = await db
        .select({ name: fieldMetadata.name })
        .from(fieldMetadata)
        .where(
          and(
            eq(fieldMetadata.workspaceId, workspaceId),
            eq(fieldMetadata.objectMetadataId, existing.id),
          ),
        );
      const known = new Set(existingFields.map((field) => field.name));
      const missing = seedObject.fields.filter(
        (field) => !known.has(field.name),
      );
      if (missing.length === 0) {
        console.log(`The ${seedObject.namePlural} catalogue is already seeded`);
        continue;
      }

      // Shipping a field adds it to every existing workspace. Other fields,
      // views and the field's known customisations remain precisely as stored.
      await db
        .insert(fieldMetadata)
        .values(
          fieldRows(
            workspaceId,
            existing.id,
            missing,
            new Map(
              seedObject.fields.map((field, index) => [field.name, index]),
            ),
          ),
        );
      console.log(`Upgraded the ${seedObject.namePlural} catalogue`);
      continue;
    }

    const [object] = await db
      .insert(objectMetadata)
      .values({
        workspaceId,
        tableName: seedObject.tableName,
        nameSingular: seedObject.nameSingular,
        namePlural: seedObject.namePlural,
        labelSingular: seedObject.labelSingular,
        labelPlural: seedObject.labelPlural,
        icon: seedObject.icon,
        isSystem: true,
        showInMenu: seedObject.showInMenu ?? true,
        menuGroup: seedObject.menuGroup ?? 'records',
        menuParent: seedObject.menuParent ?? null,
        labelIdentifierFieldName: seedObject.labelIdentifierFieldName,
        recordNumberPattern: seedObject.recordNumberPattern,
      })
      .returning();

    if (object === undefined) throw new Error('Insert returned no object');

    await db
      .insert(fieldMetadata)
      .values(
        fieldRows(
          workspaceId,
          object.id,
          seedObject.fields,
          new Map(seedObject.fields.map((field, index) => [field.name, index])),
        ),
      );

    const views: SeedView[] = seedObject.views ?? [
      { name: `All ${seedObject.labelPlural.toLowerCase()}` },
    ];

    const columns = seedObject.defaultColumns.map((fieldName, position) => ({
      fieldName,
      isVisible: true,
      position,
      width: null,
    }));

    await db.insert(view).values(
      views.map((seedView, viewIndex) => ({
        workspaceId,
        objectMetadataId: object.id,
        name: seedView.name,
        type: 'TABLE' as const,
        position: viewIndex,
        isDefault:
          seedView.isDefault ??
          (viewIndex === 0 && views.every((item) => item.isDefault !== true)),
        filters: viewFilters(seedView),
        sorts: seedView.sorts ?? [
          { fieldName: 'recordNumber', direction: 'asc' as const },
        ],
        fields: columns,
      })),
    );

    console.log(`Seeded the ${seedObject.namePlural} catalogue`);
  }
};
