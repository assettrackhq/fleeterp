import { and, eq } from 'drizzle-orm';

import { db } from '#/db/client';
import { fieldMetadata, objectMetadata, view } from '#/db/schema/metadata';
import { SEED_OBJECTS, type SeedView } from './catalogue';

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
      console.log(`The ${seedObject.namePlural} catalogue is already seeded`);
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

    await db.insert(fieldMetadata).values(
      seedObject.fields.map((field, position) => ({
        workspaceId,
        objectMetadataId: object.id,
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
        position,
      })),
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
