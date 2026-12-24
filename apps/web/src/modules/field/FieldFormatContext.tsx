import { createContext, type ReactNode, useContext } from 'react';

/**
 * How this workspace writes numbers: its own currency for a value that does not
 * carry one yet, and its locale for grouping and decimal separators.
 *
 * Empty by default, which is what a workspace that has not chosen its settings
 * yet has — nothing falls back to a country.
 */
export type FieldFormat = { currencyCode: string; locale: string };

const DEFAULT_FORMAT: FieldFormat = { currencyCode: '', locale: '' };

const FieldFormatContext = createContext<FieldFormat>(DEFAULT_FORMAT);

export const FieldFormatProvider = ({
  value,
  children,
}: {
  value: FieldFormat;
  children: ReactNode;
}) => (
  <FieldFormatContext.Provider value={value}>
    {children}
  </FieldFormatContext.Provider>
);

export const useFieldFormat = (): FieldFormat => useContext(FieldFormatContext);
