import type {
  FieldType,
  FilterOperator,
  MenuGroup,
  SelectOptionTone,
} from '@fleeterp/contracts';

/**
 * The vocabulary the catalogue is written in: what an object and a field are,
 * and the handful of field shapes every object repeats.
 *
 * The objects themselves are the files beside this one, composed in
 * `../catalogue.ts`. It is separate from the seed script
 * so that a test can build a workspace from the same definitions the
 * application ships with — a test against a hand-written catalogue would prove
 * something about the test.
 *
 * Field names, labels and every status value come from the legacy system,
 * because they are what the business already calls things.
 */
export type SeedField = {
  name: string;
  label: string;
  type: FieldType;
  isNullable?: boolean;
  isSystem?: boolean;
  isReadOnly?: boolean;
  isSearchable?: boolean;
  // What a create form starts with. A required field without one is a form the
  // user cannot submit until they have guessed what the house rule is.
  defaultValue?: unknown;
  options?: { value: string; label: string; tone: SelectOptionTone }[];
  relation?: {
    targetObjectName: string;
    targetFieldName: string;
    onDelete: 'CASCADE' | 'SET_NULL' | 'RESTRICT';
    scope?: { sourceFieldName: string; targetFieldName: string } | null;
  };
};

/**
 * The status tabs of the legacy list screens are saved views here, which is the
 * whole point of the views table: "Prepared" is a row a user could edit or
 * delete, not a tab compiled into the frontend.
 */
export type SeedView = {
  name: string;
  status?: string[];
  /**
   * A view that narrows on something other than status — the resellers among
   * the customers, the subscriptions billed to one. Three legacy menu entries
   * over one table are three of these, not three objects.
   */
  filter?: { fieldName: string; operator: FilterOperator; value: unknown };
  sorts?: { fieldName: string; direction: 'asc' | 'desc' }[];
  // The tab that opens first. The legacy order puts the smallest queue on the
  // left; which one a user lands on is a separate question.
  isDefault?: boolean;
};

export type SeedObject = {
  tableName: string;
  nameSingular: string;
  namePlural: string;
  labelSingular: string;
  labelPlural: string;
  icon: string;
  labelIdentifierFieldName: string;
  recordNumberPattern: string;
  // A child object is reached through its parent, not from the sidebar.
  showInMenu?: boolean;
  // Lookup catalogues get their own sidebar group; operational records get the
  // first one. Defaults to 'records'.
  menuGroup?: MenuGroup;
  // Objects that share one of these collapse into a node of that name inside
  // their group. A module with four screens is one line in the menu until
  // someone opens it.
  menuParent?: string;
  fields: SeedField[];
  defaultColumns: string[];
  views?: SeedView[];
};

export const auditFields: SeedField[] = [
  {
    name: 'createdAt',
    label: 'Created',
    type: 'DATE_TIME',
    isSystem: true,
    isReadOnly: true,
  },
  {
    name: 'updatedAt',
    label: 'Updated',
    type: 'DATE_TIME',
    isSystem: true,
    isReadOnly: true,
  },
];

export const idField: SeedField = {
  name: 'id',
  label: 'ID',
  type: 'UUID',
  isSystem: true,
  isReadOnly: true,
  isNullable: false,
};

export const recordNumberField = (label: string): SeedField => ({
  name: 'recordNumber',
  label,
  type: 'TEXT',
  isReadOnly: true,
  isNullable: false,
  isSearchable: true,
});

/**
 * The name column of a lookup table. Every catalogue has exactly one, it is
 * what the record is called everywhere it is referenced, and it is required —
 * a nameless lookup row is a blank entry in every picker that points at it.
 */
export const lookupNameField: SeedField = {
  name: 'name',
  label: 'Name',
  type: 'TEXT',
  isNullable: false,
  isSearchable: true,
};

export const lookupRelation = (
  name: string,
  label: string,
  targetObjectName: string,
  onDelete: 'CASCADE' | 'SET_NULL' | 'RESTRICT' = 'SET_NULL',
  // `[fieldOnThisRecord, columnOnTheTarget]` — the pair that narrows the
  // picker, e.g. a division has to belong to the customer already chosen.
  scope?: [string, string],
): SeedField => ({
  name,
  label,
  type: 'RELATION_TO_ONE',
  relation: {
    targetObjectName,
    targetFieldName: 'id',
    onDelete,
    scope:
      scope === undefined
        ? null
        : { sourceFieldName: scope[0], targetFieldName: scope[1] },
  },
});

export const customerRelation = (label = 'Customer'): SeedField => ({
  name: 'customerId',
  label,
  type: 'RELATION_TO_ONE',
  relation: {
    targetObjectName: 'customers',
    targetFieldName: 'id',
    onDelete: 'RESTRICT',
  },
});
