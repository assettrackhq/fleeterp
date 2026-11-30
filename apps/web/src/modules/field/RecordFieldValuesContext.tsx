import { createContext, type ReactNode, useContext } from 'react';

/**
 * The other values of the record being edited.
 *
 * One field sometimes needs to see another: a division picker has to know which
 * customer was chosen, a SIM type picker which provider. Passing the whole
 * record down through every Input's props would put a form concern into the
 * signature of all 21 field types, so the values travel as context and only the
 * inputs that need them read it.
 *
 * Empty by default, which is the honest answer where there is no record — the
 * filter bar edits a value that belongs to no row, and a scoped picker there
 * simply offers everything.
 */
const RecordFieldValuesContext = createContext<Record<string, unknown>>({});

export const RecordFieldValuesProvider = ({
  values,
  children,
}: {
  values: Record<string, unknown>;
  children: ReactNode;
}) => (
  <RecordFieldValuesContext.Provider value={values}>
    {children}
  </RecordFieldValuesContext.Provider>
);

export const useRecordFieldValues = (): Record<string, unknown> =>
  useContext(RecordFieldValuesContext);

/**
 * A relation value is a `{ id, label }` chip when it comes from the server and
 * a plain id once a picker has written it, so a reader has to accept both.
 */
export const asRecordId = (value: unknown): string | null => {
  if (typeof value === 'string') return value;

  if (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string'
  ) {
    return value.id;
  }

  return null;
};
