import { useFieldFormat } from '../FieldFormatContext';
import type { FieldDisplayProps } from '../types';
import { formatCurrency } from '../utils/format';
import { asCurrency } from '../utils/valueGuards';
import { EmptyFieldDisplay } from './EmptyFieldDisplay';

export const CurrencyFieldDisplay = ({ value }: FieldDisplayProps) => {
  const { locale } = useFieldFormat();
  const money = asCurrency(value);

  if (money === null) return <EmptyFieldDisplay />;

  return <span className="tabular-nums">{formatCurrency(money, locale)}</span>;
};
