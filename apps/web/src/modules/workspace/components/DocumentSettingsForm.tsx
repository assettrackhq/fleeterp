import type { DocumentSettings } from '@fleeterp/contracts';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { orpc } from '@/lib/orpc';
import { Button } from '@/ui/input/button';
import { Input } from '@/ui/input/input';
import { Textarea } from '@/ui/input/textarea';
import { SettingsField } from '@/ui/layout/settingsField';
import { SettingsSection } from '@/ui/layout/settingsSection';

type BankKey = Exclude<
  keyof DocumentSettings,
  'documentTerms' | 'quotationValidityDays'
>;

const BANK_FIELDS: { key: BankKey; label: string; hint?: string }[] = [
  { key: 'bankAccountName', label: 'Account name' },
  { key: 'bankAccountNumber', label: 'Account number' },
  {
    key: 'bankIban',
    label: 'IBAN',
    hint: 'Printed when set; leave empty where a country does not use one.',
  },
  {
    key: 'bankSwift',
    label: 'SWIFT/BIC',
    hint: 'Printed when set; leave empty for a domestic account.',
  },
  { key: 'bankName', label: 'Bank' },
  { key: 'bankBranch', label: 'Branch' },
  {
    key: 'bankBsb',
    label: 'BSB',
    hint: 'Australian and New Zealand bank state branch number.',
  },
];

export type DocumentSettingsFormProps = {
  canEdit: boolean;
};

/**
 * What a printed quotation, invoice or credit note says besides itself: the
 * bank to pay into, the numbered disclaimer, and how long a quote stands.
 */
export const DocumentSettingsForm = ({
  canEdit,
}: DocumentSettingsFormProps) => {
  const { data: settings } = useSuspenseQuery(
    orpc.workspace.documentSettings.queryOptions({ input: {} }),
  );
  const [draft, setDraft] = useState<DocumentSettings>(settings);

  const save = useMutation(
    orpc.workspace.updateDocumentSettings.mutationOptions({
      onSuccess: (updated) => {
        setDraft(updated);
        toast.success('Document settings saved');
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  const isDirty = JSON.stringify(draft) !== JSON.stringify(settings);
  const set = <TKey extends keyof DocumentSettings>(
    key: TKey,
    value: DocumentSettings[TKey],
  ) => setDraft((previous) => ({ ...previous, [key]: value }));

  return (
    <SettingsSection
      description="Printed on every quotation, invoice and credit note."
      title="Documents"
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(draft);
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {BANK_FIELDS.map((field) => (
            <SettingsField
              hint={field.hint}
              htmlFor={`documents-${field.key}`}
              key={field.key}
              label={field.label}
            >
              <Input
                disabled={!canEdit}
                id={`documents-${field.key}`}
                onChange={(event) => set(field.key, event.target.value)}
                value={draft[field.key] ?? ''}
              />
            </SettingsField>
          ))}

          <SettingsField
            hint="Printed under a quotation's number."
            htmlFor="documents-validity"
            label="Quotation validity (days)"
          >
            <Input
              disabled={!canEdit}
              id="documents-validity"
              max={365}
              min={0}
              onChange={(event) =>
                set('quotationValidityDays', event.target.valueAsNumber || 0)
              }
              type="number"
              value={draft.quotationValidityDays}
            />
          </SettingsField>

          <SettingsField
            hint="One point per line; the print numbers them."
            htmlFor="documents-terms"
            label="Disclaimer"
            span="full"
          >
            <Textarea
              disabled={!canEdit}
              id="documents-terms"
              onChange={(event) => set('documentTerms', event.target.value)}
              rows={5}
              value={draft.documentTerms ?? ''}
            />
          </SettingsField>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
            <Button
              disabled={!isDirty || save.isPending}
              onClick={() => setDraft(settings)}
              type="button"
              variant="ghost"
            >
              Discard
            </Button>
            <Button disabled={!isDirty || save.isPending} type="submit">
              {save.isPending ? 'Saving…' : 'Save changes'}
            </Button>
          </div>
        )}
      </form>
    </SettingsSection>
  );
};
