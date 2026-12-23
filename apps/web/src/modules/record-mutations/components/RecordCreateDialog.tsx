import type { FieldMetadata, ObjectMetadata } from '@fleeterp/contracts';
import { useState } from 'react';
import { RecordFieldValuesProvider } from '@/modules/field/RecordFieldValuesContext';
import { getFieldTypeDefinition } from '@/modules/field/registry';
import { defaultFieldValue } from '@/modules/field/utils/defaultFieldValue';
import { inSentence } from '@/modules/object-metadata/utils/inSentence';
import { Button } from '@/ui/input/button';
import { Label } from '@/ui/input/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/ui/overlay/dialog';
import { useCreateRecord } from '../hooks/useCreateRecord';

export type RecordCreateDialogProps = {
  object: ObjectMetadata;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (recordId: string) => void;
  /**
   * Values the record is created with that the form does not ask for — the
   * document a line is being added to. Mount the dialog when it opens if these
   * change between uses: they are read once, into the form's first state.
   */
  presetValues?: Record<string, unknown>;
};

// A form is the object's writable fields, in metadata order. Adding a field to
// an object adds it to every create form; nothing here changes.
const isWritable = (field: FieldMetadata): boolean =>
  !field.isSystem && !field.isReadOnly;

export const RecordCreateDialog = ({
  object,
  open,
  onOpenChange,
  onCreated,
  presetValues = {},
}: RecordCreateDialogProps) => {
  const fields = object.fields.filter(
    (field) => isWritable(field) && !(field.name in presetValues),
  );
  const createRecord = useCreateRecord();

  const [values, setValues] = useState<Record<string, unknown>>(() => ({
    ...Object.fromEntries(
      fields.map((field) => [field.name, defaultFieldValue(field)]),
    ),
    ...presetValues,
  }));

  const submit = async () => {
    const created = await createRecord.mutateAsync({
      objectName: object.namePlural,
      values,
    });

    onOpenChange(false);
    onCreated(String(created.id));
  };

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="flex max-w-2xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b border-border px-4 py-3 pr-14">
          <DialogTitle>New {inSentence(object.labelSingular)}</DialogTitle>
          <DialogDescription>
            Fields marked required must be filled before saving.
          </DialogDescription>
        </DialogHeader>

        <RecordFieldValuesProvider values={values}>
          <form
            className="grid min-h-0 flex-1 grid-cols-1 content-start gap-x-4 gap-y-3 overflow-y-auto px-4 py-4 sm:grid-cols-2"
            id="record-create-form"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            {fields.map((field, index) => {
              const { Input, formSpan } = getFieldTypeDefinition(field.type);

              return (
                <div
                  className={
                    // One column on a phone, so `full` is the width it already
                    // has; spanning two there would invent a second column.
                    formSpan === 'full'
                      ? 'flex flex-col gap-1.5 sm:col-span-2'
                      : 'flex min-w-0 flex-col gap-1.5'
                  }
                  key={field.id}
                >
                  <Label>
                    {field.label}
                    {!field.isNullable && (
                      <span className="text-status-danger"> *</span>
                    )}
                  </Label>
                  <Input
                    autoFocus={index === 0}
                    field={field}
                    isReadOnly={false}
                    onCancel={() => onOpenChange(false)}
                    onChange={(value) =>
                      setValues((previous) => ({
                        ...previous,
                        [field.name]: value,
                      }))
                    }
                    onCommit={() => undefined}
                    value={values[field.name]}
                  />
                </div>
              );
            })}
          </form>
        </RecordFieldValuesProvider>

        <DialogFooter className="shrink-0 border-t border-border px-4 py-3">
          <Button
            onClick={() => onOpenChange(false)}
            type="button"
            variant="ghost"
          >
            Cancel
          </Button>
          <Button
            disabled={createRecord.isPending}
            form="record-create-form"
            type="submit"
          >
            {createRecord.isPending ? 'Creating…' : 'Create'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
