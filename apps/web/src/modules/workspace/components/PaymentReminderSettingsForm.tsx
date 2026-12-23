import {
  PAYMENT_REMINDER_PLACEHOLDERS,
  type PaymentReminderSettings,
  paymentReminderSettingsSchema,
} from '@fleeterp/contracts';
import { Eye, Save } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/ui/input/button';
import { Input } from '@/ui/input/input';
import { Switch } from '@/ui/input/switch';
import { Textarea } from '@/ui/input/textarea';
import { SettingsField } from '@/ui/layout/settingsField';
import { SettingsSection } from '@/ui/layout/settingsSection';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/ui/overlay/dialog';
import { usePaymentReminderSettings } from '../hooks/usePaymentReminderSettings';
import {
  parseReminderDays,
  paymentReminderFormError,
  samplePaymentReminderMessage,
} from '../paymentReminderForm';

const PLACEHOLDER_HINT = PAYMENT_REMINDER_PLACEHOLDERS.map(
  (name) => `{{${name}}}`,
).join('  ');

export type PaymentReminderSettingsFormProps = { canEdit: boolean };

export const PaymentReminderSettingsForm = ({
  canEdit,
}: PaymentReminderSettingsFormProps) => {
  const { settings, mutation } = usePaymentReminderSettings();
  const [draft, setDraft] = useState<PaymentReminderSettings>(settings);
  const [days, setDays] = useState(settings.days.join(', '));
  const [error, setError] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const set = <TKey extends keyof PaymentReminderSettings>(
    key: TKey,
    value: PaymentReminderSettings[TKey],
  ) => setDraft((previous) => ({ ...previous, [key]: value }));
  const readDraft = () =>
    paymentReminderSettingsSchema.parse({
      ...draft,
      days: parseReminderDays(days),
    });
  const preview = samplePaymentReminderMessage(
    (() => {
      const parsed = paymentReminderSettingsSchema.safeParse({
        ...draft,
        days: days.split(',').map((day) => Number(day.trim())),
      });
      return parsed.success ? parsed.data : settings;
    })(),
  );

  return (
    <SettingsSection
      title="Payment reminders"
      description="Email an unpaid invoice with its PDF attached. Reminders use the billing email account and stop when the invoice is settled or canceled. Each customer can also opt out on their own record."
      action={
        <div className="flex shrink-0 items-center gap-2 pt-0.5">
          <span className="text-label text-muted-foreground">Enabled</span>
          <Switch
            aria-label="Enable payment reminders"
            checked={draft.enabled}
            disabled={!canEdit}
            onCheckedChange={(enabled) => set('enabled', enabled)}
          />
        </div>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          setError(null);
          try {
            mutation.mutate(readDraft(), {
              onSuccess: (updated) => {
                setDraft(updated);
                setDays(updated.days.join(', '));
                toast.success('Payment reminders saved');
              },
              onError: (cause) => toast.error(cause.message),
            });
          } catch (caught: unknown) {
            setError(paymentReminderFormError(caught));
          }
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <SettingsField
            htmlFor="payment-reminder-days"
            label="Days after the due date"
            hint="Comma-separated days from 0 to 365. Use 0 for the due date. Each offset is sent once per invoice."
            span="full"
          >
            <Input
              disabled={!canEdit}
              id="payment-reminder-days"
              onChange={(event) => setDays(event.target.value)}
              placeholder="3, 7, 14"
              value={days}
            />
          </SettingsField>
          <SettingsField
            htmlFor="payment-reminder-subject"
            label="Email subject"
            span="full"
          >
            <Input
              disabled={!canEdit}
              id="payment-reminder-subject"
              onChange={(event) => set('subject', event.target.value)}
              value={draft.subject}
            />
          </SettingsField>
          <SettingsField
            htmlFor="payment-reminder-body"
            label="Email body"
            hint={PLACEHOLDER_HINT}
            span="full"
          >
            <Textarea
              disabled={!canEdit}
              id="payment-reminder-body"
              onChange={(event) => set('body', event.target.value)}
              rows={12}
              value={draft.body}
            />
          </SettingsField>
        </div>
        {error !== null && (
          <p className="text-label text-tone-danger">{error}</p>
        )}
        <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsPreviewOpen(true)}
          >
            <Eye className="size-4" /> Preview
          </Button>
          <Button type="submit" disabled={!canEdit || mutation.isPending}>
            <Save className="size-4" />
            {mutation.isPending ? 'Saving…' : 'Save reminders'}
          </Button>
        </div>
      </form>
      <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reminder preview</DialogTitle>
            <DialogDescription>
              Sample text only. Sending uses the actual invoice and workspace
              details.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-md border border-border bg-muted/50 p-4">
            <p className="font-medium">{preview.subject}</p>
            <pre className="mt-4 whitespace-pre-wrap font-sans text-body">
              {preview.body}
            </pre>
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => setIsPreviewOpen(false)}>
              Close preview
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SettingsSection>
  );
};
