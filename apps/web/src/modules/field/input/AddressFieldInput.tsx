import { Input } from '@/ui/input/input';
import { useFieldInputKeys } from '../hooks/useFieldInputKeys';
import type { FieldInputProps } from '../types';
import { type AddressValue, asAddress } from '../utils/valueGuards';

const EMPTY: AddressValue = {
  line1: null,
  line2: null,
  city: null,
  state: null,
  postcode: null,
  country: null,
};

const PARTS: { key: keyof AddressValue; label: string; span: string }[] = [
  { key: 'line1', label: 'Address line 1', span: 'col-span-2' },
  { key: 'line2', label: 'Address line 2', span: 'col-span-2' },
  { key: 'city', label: 'City', span: 'col-span-1' },
  { key: 'state', label: 'Province', span: 'col-span-1' },
  { key: 'postcode', label: 'Postcode', span: 'col-span-1' },
  { key: 'country', label: 'Country (2 letters)', span: 'col-span-1' },
];

export const AddressFieldInput = ({
  value,
  onChange,
  onCommit,
  onCancel,
  isReadOnly,
  autoFocus,
}: FieldInputProps) => {
  const address = asAddress(value) ?? EMPTY;
  const keys = useFieldInputKeys({ onCommit, onCancel });

  return (
    <div className="grid grid-cols-2 gap-2">
      {PARTS.map((part, index) => (
        <div className={part.span} key={part.key}>
          <Input
            aria-label={part.label}
            autoFocus={autoFocus && index === 0}
            disabled={isReadOnly}
            maxLength={part.key === 'country' ? 2 : undefined}
            onBlur={onCommit}
            onChange={(event) => {
              const next = event.target.value;
              onChange({ ...address, [part.key]: next === '' ? null : next });
            }}
            placeholder={part.label}
            value={address[part.key] ?? ''}
            {...keys}
          />
        </div>
      ))}
    </div>
  );
};
