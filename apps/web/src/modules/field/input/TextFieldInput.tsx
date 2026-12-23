import type { FieldType } from '@fleeterp/contracts';
import { Input } from '@/ui/input/input';
import { useFieldInputKeys } from '../hooks/useFieldInputKeys';
import type { FieldInputProps } from '../types';
import { asString } from '../utils/valueGuards';

/**
 * Serves every single-line string type. The type only changes the keyboard and
 * the browser's own validation — the editing behaviour is identical, so one
 * component covers TEXT, EMAIL, LINK, PHONE, MSISDN, IMEI and UUID.
 */
const HTML_INPUT_TYPE: Partial<Record<FieldType, string>> = {
  EMAIL: 'email',
  LINK: 'url',
  PHONE: 'tel',
  MSISDN: 'tel',
};

const INPUT_MODE: Partial<Record<FieldType, 'numeric' | 'tel'>> = {
  IMEI: 'numeric',
  MSISDN: 'tel',
  PHONE: 'tel',
};

const IS_MONOSPACE: Partial<Record<FieldType, boolean>> = {
  IMEI: true,
  MSISDN: true,
  UUID: true,
  PHONE: true,
};

export const TextFieldInput = ({
  field,
  value,
  onChange,
  onCommit,
  onCancel,
  isReadOnly,
  autoFocus,
}: FieldInputProps) => (
  <Input
    autoFocus={autoFocus}
    className={
      IS_MONOSPACE[field.type] === true ? 'font-mono text-caption' : ''
    }
    disabled={isReadOnly}
    inputMode={INPUT_MODE[field.type]}
    maxLength={field.type === 'IMEI' ? 15 : undefined}
    onBlur={onCommit}
    onChange={(event) => onChange(event.target.value)}
    type={HTML_INPUT_TYPE[field.type] ?? 'text'}
    value={asString(value) ?? ''}
    {...useFieldInputKeys({ onCommit, onCancel })}
  />
);
