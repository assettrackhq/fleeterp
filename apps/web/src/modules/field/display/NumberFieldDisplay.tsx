import { useFieldFormat } from '../FieldFormatContext';
import type { FieldDisplayProps } from '../types';
import { formatNumber } from '../utils/format';
import { asNumber } from '../utils/valueGuards';
import { EmptyFieldDisplay } from './EmptyFieldDisplay';

export const NumberFieldDisplay = ({ value }: FieldDisplayProps) => {
  const { locale } = useFieldFormat();
  const amount = asNumber(value);

  if (amount === null) return <EmptyFieldDisplay />;

  return <span className="tabular-nums">{formatNumber(amount, locale)}</span>;
};
