import type { FieldMetadata, ObjectMetadata } from '@fleeterp/contracts';
import { RecordFieldValuesProvider } from '@/modules/field/RecordFieldValuesContext';
import { RecordDetailField } from './RecordDetailField';

export type RecordFieldListProps = {
  object: ObjectMetadata;
  record: Record<string, unknown>;
  canEdit: boolean;
  onCommit: (fieldName: string, value: unknown) => void;
};

const byPosition = (a: FieldMetadata, b: FieldMetadata): number =>
  a.position - b.position;

/**
 * A detail page is a list of fields, each rendered by its type's Display or
 * Input. Business fields first; the audit trail and the identifiers are put in
 * their own section rather than mixed into the form.
 */
export const RecordFieldList = ({
  object,
  record,
  canEdit,
  onCommit,
}: RecordFieldListProps) => {
  const fields = [...object.fields].sort(byPosition);
  const businessFields = fields.filter((field) => !field.isSystem);
  const systemFields = fields.filter((field) => field.isSystem);

  return (
    <RecordFieldValuesProvider values={record}>
      <div className="space-y-3">
        <section className="overflow-hidden rounded-lg border border-border bg-card">
          <header className="flex h-head items-center border-b border-border px-4">
            <h2 className="text-field font-semibold">Details</h2>
          </header>
          <dl className="grid gap-x-6 gap-y-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {businessFields.map((field) => (
              <RecordDetailField
                canEdit={canEdit}
                field={field}
                key={field.id}
                onCommit={(value) => onCommit(field.name, value)}
                value={record[field.name]}
              />
            ))}
          </dl>
        </section>

        <section className="overflow-hidden rounded-lg border border-border bg-card">
          <header className="flex h-head items-center border-b border-border px-4">
            <h2 className="text-field font-semibold">System</h2>
          </header>
          <dl className="grid gap-x-6 gap-y-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {systemFields.map((field) => (
              <RecordDetailField
                canEdit={false}
                field={field}
                key={field.id}
                onCommit={() => undefined}
                value={record[field.name]}
              />
            ))}
          </dl>
        </section>
      </div>
    </RecordFieldValuesProvider>
  );
};
