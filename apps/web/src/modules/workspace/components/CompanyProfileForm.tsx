import type {
  WorkspaceProfile,
  WorkspaceProfileUpdate,
} from '@fleeterp/contracts';
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { orpc } from '@/lib/orpc';
import { UploadButton } from '@/modules/attachments/components/UploadButton';
import { fileUrl } from '@/modules/attachments/uploadFile';
import { Button } from '@/ui/input/button';
import { Input } from '@/ui/input/input';
import { Switch } from '@/ui/input/switch';
import { SettingsField } from '@/ui/layout/settingsField';
import { SettingsSection } from '@/ui/layout/settingsSection';

const toDraft = (profile: WorkspaceProfile): WorkspaceProfileUpdate => ({
  name: profile.name,
  address: profile.address,
  address2: profile.address2,
  website: profile.website,
  contactNo: profile.contactNo,
  gstNo: profile.gstNo,
  csEmail: profile.csEmail,
  currencyCode: profile.currencyCode,
  locale: profile.locale,
  timeZone: profile.timeZone,
  taxName: profile.taxName,
  taxRate: profile.taxRate,
  isTaxInclusive: profile.isTaxInclusive,
  logoPath: profile.logoPath,
});

type TextKey = Exclude<
  keyof WorkspaceProfileUpdate,
  'name' | 'logoPath' | 'taxRate' | 'isTaxInclusive'
>;

const TEXT_FIELDS: {
  key: TextKey;
  label: string;
  span?: 'full';
  hint?: string;
  placeholder?: string;
}[] = [
  { key: 'address', label: 'Address', span: 'full' },
  { key: 'address2', label: 'Address line 2', span: 'full' },
  { key: 'website', label: 'Website', placeholder: 'www.example.com' },
  { key: 'contactNo', label: 'Contact number' },
  { key: 'gstNo', label: 'Tax registration number' },
  {
    key: 'csEmail',
    label: 'Customer service e-mail',
    hint: 'Shown to customers on job forms and printed documents.',
  },
  {
    key: 'currencyCode',
    label: 'Currency',
    hint: 'Three-letter ISO 4217 code, e.g. EUR or USD.',
  },
  {
    key: 'locale',
    label: 'Locale',
    hint: 'Language and number format, e.g. en-US or pl-PL.',
  },
  {
    key: 'timeZone',
    label: 'Time zone',
    hint: 'The clock printed documents show times on.',
    placeholder: 'Europe/Warsaw',
  },
  {
    key: 'taxName',
    label: 'Tax name',
    hint: 'What this company calls its tax: VAT, GST or Sales tax.',
    placeholder: 'VAT',
  },
];

export type CompanyProfileFormProps = {
  canEdit: boolean;
};

export const CompanyProfileForm = ({ canEdit }: CompanyProfileFormProps) => {
  const queryClient = useQueryClient();
  const { data: profile } = useSuspenseQuery(
    orpc.workspace.get.queryOptions({ input: {} }),
  );
  const [draft, setDraft] = useState<WorkspaceProfileUpdate>(() =>
    toDraft(profile),
  );

  const save = useMutation(
    orpc.workspace.update.mutationOptions({
      onSuccess: (updated) => {
        queryClient.setQueryData(
          orpc.workspace.get.queryKey({ input: {} }),
          updated,
        );
        setDraft(toDraft(updated));
        toast.success('Company profile saved');
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  const isDirty = JSON.stringify(draft) !== JSON.stringify(toDraft(profile));

  return (
    <SettingsSection
      description="Identity and contact details used across printed documents and outgoing mail."
      title="Company"
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(draft);
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <SettingsField htmlFor="company-name" label="Company name">
            <Input
              disabled={!canEdit}
              id="company-name"
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  name: event.target.value,
                }))
              }
              required
              value={draft.name}
            />
          </SettingsField>

          <SettingsField
            hint="Set when the workspace was created; it appears in URLs."
            htmlFor="company-slug"
            label="Workspace key"
          >
            <Input disabled id="company-slug" readOnly value={profile.slug} />
          </SettingsField>

          {TEXT_FIELDS.map((field) => (
            <SettingsField
              hint={field.hint}
              htmlFor={`company-${field.key}`}
              key={field.key}
              label={field.label}
              span={field.span}
            >
              <Input
                disabled={!canEdit}
                id={`company-${field.key}`}
                onChange={(event) =>
                  setDraft((previous) => ({
                    ...previous,
                    [field.key]: event.target.value,
                  }))
                }
                placeholder={field.placeholder}
                value={draft[field.key] ?? ''}
              />
            </SettingsField>
          ))}

          <SettingsField
            hint="The percentage added to documents that charge tax. Enter 0 for none."
            htmlFor="company-taxRate"
            label="Default tax rate (%)"
          >
            <Input
              disabled={!canEdit}
              id="company-taxRate"
              max={100}
              min={0}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  taxRate: event.target.valueAsNumber || 0,
                }))
              }
              step="0.01"
              type="number"
              value={draft.taxRate}
            />
          </SettingsField>

          <SettingsField
            hint="Turn on when the prices you enter already include tax. Printed documents state which way they are priced."
            htmlFor="company-taxInclusive"
            label="Prices include tax"
          >
            <Switch
              aria-label="Prices include tax"
              checked={draft.isTaxInclusive}
              disabled={!canEdit}
              id="company-taxInclusive"
              onCheckedChange={(checked) =>
                setDraft((previous) => ({
                  ...previous,
                  isTaxInclusive: checked,
                }))
              }
            />
          </SettingsField>

          <SettingsField
            hint="PNG or JPEG. Printed on quotations, invoices, credit notes and job forms."
            htmlFor="company-logo"
            label="Company logo"
            span="full"
          >
            <div className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-background px-3 py-3">
              {draft.logoPath !== null &&
                draft.logoPath === profile.logoPath &&
                draft.logoPath.startsWith('/files/') && (
                  <div className="grid size-16 shrink-0 place-items-center rounded-md bg-muted p-2">
                    <img
                      alt="Company logo preview"
                      className="max-h-full max-w-full object-contain"
                      src={fileUrl(draft.logoPath)}
                    />
                  </div>
                )}
              <UploadButton
                accept="image/png,image/jpeg"
                disabled={!canEdit}
                id="company-logo"
                label={draft.logoPath ? 'Replace logo' : 'Upload logo'}
                onUploaded={(file) =>
                  setDraft((previous) => ({
                    ...previous,
                    logoPath: file.path,
                  }))
                }
              />
              {canEdit && draft.logoPath && (
                <Button
                  onClick={() =>
                    setDraft((previous) => ({ ...previous, logoPath: null }))
                  }
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  Remove logo
                </Button>
              )}
            </div>
          </SettingsField>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
            <Button
              disabled={!isDirty || save.isPending}
              onClick={() => setDraft(toDraft(profile))}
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
