import { Switch } from '@/ui/input/switch';
import type { FieldInputProps } from '../types';
import { asBoolean } from '../utils/valueGuards';

export const BooleanFieldInput = ({
  value,
  onChange,
  onCommit,
  isReadOnly,
}: FieldInputProps) => (
  <Switch
    checked={asBoolean(value) ?? false}
    disabled={isReadOnly}
    onCheckedChange={(checked) => {
      onChange(checked);
      // A toggle has no separate confirm step; flipping it is the commit.
      onCommit(checked);
    }}
  />
);
