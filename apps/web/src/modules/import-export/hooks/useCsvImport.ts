import type { FieldMetadata, ObjectMetadata } from '@fleeterp/contracts';
import { useState } from 'react';
import { toast } from 'sonner';
import { useCreateRecord } from '@/modules/record-mutations/hooks/useCreateRecord';
import { mapColumnsToFields, SKIP } from '../utils/csvMapping';
import { parseCsv } from '../utils/parseCsv';

/**
 * The state of one import: the parsed file, which column feeds which field, and
 * the run itself.
 *
 * note: the creates go one request per row, which is fine for the few hundred
 * rows a branch actually imports. A bulk endpoint behind the `batch` queue is
 * the upgrade path for a full data migration.
 */
export const useCsvImport = (
  object: ObjectMetadata,
  fields: FieldMetadata[],
) => {
  const createRecord = useCreateRecord();
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<number, string>>({});
  const [importedCount, setImportedCount] = useState<number | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const header = rows[0] ?? [];
  const dataRows = rows.slice(1);

  const accept = (file: File | undefined) => {
    if (file === undefined) return;

    setFileName(file.name);
    setImportedCount(null);
    void file.text().then((text) => {
      const parsed = parseCsv(text);

      setRows(parsed);
      setMapping(mapColumnsToFields(parsed[0] ?? [], fields));
    });
  };

  // A dialog that reopens holding the last file's column mapping is worse than
  // one that starts blank, so closing forgets everything.
  const reset = () => {
    setRows([]);
    setMapping({});
    setImportedCount(null);
    setFileName(null);
  };

  const run = async () => {
    let imported = 0;

    for (const row of dataRows) {
      const values = Object.fromEntries(
        row
          .map((value, index) => [mapping[index] ?? SKIP, value] as const)
          .filter(([name, value]) => name !== SKIP && value !== ''),
      );

      try {
        await createRecord.mutateAsync({
          objectName: object.namePlural,
          values,
        });
        imported += 1;
      } catch {
        // The toast from the mutation already says which row failed; keep
        // importing the rest rather than losing the whole file to one bad cell.
      }
    }

    setImportedCount(imported);
    toast.success(`Imported ${imported} of ${dataRows.length} rows`);
  };

  return {
    header,
    dataRows,
    mapping,
    fileName,
    importedCount,
    isPending: createRecord.isPending,
    accept,
    reset,
    run,
    setColumnField: (index: number, fieldName: string) =>
      setMapping((previous) => ({ ...previous, [index]: fieldName })),
  };
};
