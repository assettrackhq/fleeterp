import type { FieldDisplayProps } from '../types';
import { asAddress } from '../utils/valueGuards';
import { EmptyFieldDisplay } from './EmptyFieldDisplay';

export const AddressFieldDisplay = ({ value }: FieldDisplayProps) => {
  const address = asAddress(value);

  const parts =
    address === null
      ? []
      : [
          address.line1,
          address.line2,
          address.city,
          address.state,
          address.postcode,
          address.country,
        ].filter(
          (part): part is string => typeof part === 'string' && part !== '',
        );

  if (parts.length === 0) return <EmptyFieldDisplay />;

  return <span className="truncate">{parts.join(', ')}</span>;
};
