import { EMAIL_ENCRYPTIONS } from '@fleeterp/contracts';
import { Input } from '@/ui/input/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ui/input/select';
import { SettingsField } from '@/ui/layout/settingsField';
import type { EmailAccountDraft } from '../utils/emailAccountDraft';

/**
 * The SMTP fields themselves. The form has an `id` rather than its own submit
 * button so the dialog footer can drive it.
 */
export const EmailAccountForm = ({
  id,
  draft,
  password,
  hasStoredPassword,
  onChange,
  onPasswordChange,
  onSubmit,
}: {
  id: string;
  draft: EmailAccountDraft;
  password: string;
  hasStoredPassword: boolean;
  onChange: <TKey extends keyof EmailAccountDraft>(
    key: TKey,
    value: EmailAccountDraft[TKey],
  ) => void;
  onPasswordChange: (password: string) => void;
  onSubmit: () => void;
}) => (
  <form
    className="grid gap-4 py-2 sm:grid-cols-2"
    id={id}
    onSubmit={(event) => {
      event.preventDefault();
      onSubmit();
    }}
  >
    <SettingsField htmlFor="account-email" label="From address">
      <Input
        id="account-email"
        onChange={(event) => onChange('email', event.target.value)}
        required
        type="email"
        value={draft.email}
      />
    </SettingsField>

    <SettingsField htmlFor="account-reply-to" label="Reply-to">
      <Input
        id="account-reply-to"
        onChange={(event) =>
          onChange(
            'replyTo',
            event.target.value === '' ? null : event.target.value,
          )
        }
        type="email"
        value={draft.replyTo ?? ''}
      />
    </SettingsField>

    <SettingsField htmlFor="account-host" label="SMTP host">
      <Input
        id="account-host"
        onChange={(event) => onChange('host', event.target.value)}
        placeholder="smtp.office365.com"
        required
        value={draft.host}
      />
    </SettingsField>

    <SettingsField htmlFor="account-port" label="Port">
      <Input
        id="account-port"
        max={65535}
        min={1}
        onChange={(event) => onChange('port', Number(event.target.value))}
        required
        type="number"
        value={draft.port}
      />
    </SettingsField>

    <SettingsField htmlFor="account-username" label="Username">
      <Input
        id="account-username"
        onChange={(event) =>
          onChange(
            'username',
            event.target.value === '' ? null : event.target.value,
          )
        }
        value={draft.username ?? ''}
      />
    </SettingsField>

    <SettingsField htmlFor="account-encryption" label="Encryption">
      <Select
        onValueChange={(value) =>
          onChange('encryption', value as EmailAccountDraft['encryption'])
        }
        value={draft.encryption}
      >
        <SelectTrigger id="account-encryption">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {EMAIL_ENCRYPTIONS.map((encryption) => (
            <SelectItem key={encryption} value={encryption}>
              {encryption.toUpperCase()}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </SettingsField>

    <SettingsField
      hint={
        hasStoredPassword
          ? 'A password is stored. Leave blank to keep it.'
          : 'Stored encrypted; it is never sent back to the browser.'
      }
      htmlFor="account-password"
      label="Password"
      span="full"
    >
      <Input
        autoComplete="new-password"
        id="account-password"
        onChange={(event) => onPasswordChange(event.target.value)}
        placeholder={hasStoredPassword ? '••••••••' : 'Set a password'}
        type="password"
        value={password}
      />
    </SettingsField>
  </form>
);
