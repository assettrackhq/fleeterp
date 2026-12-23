import type {
  DuplicateMode,
  FieldMetadata,
  ObjectMetadata,
} from '@fleeterp/contracts';
import { parseCsv, serializeCsv } from '@fleeterp/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { orpc } from '@/lib/orpc';
import { useCreateRecord } from '@/modules/record-mutations/hooks/useCreateRecord';
import { mapColumnsToFields, SKIP } from '../utils/csvMapping';
import { downloadFile } from '../utils/downloadFile';
import { selectImportJob, supportedImportObject } from '../utils/importRequest';

export const useCsvImport = (
  object: ObjectMetadata,
  fields: FieldMetadata[],
) => {
  const objectName = supportedImportObject(object.namePlural);
  const queryClient = useQueryClient();
  const createRecord = useCreateRecord();
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<number, string>>({});
  const [importedCount, setImportedCount] = useState<number | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [csvText, setCsvText] = useState<string | null>(null);
  const [duplicateMode, setDuplicateMode] = useState<DuplicateMode>('skip');
  const latest = useQuery(
    orpc.imports.latest.queryOptions({
      input: { objectName: objectName ?? 'customers' },
      enabled: objectName !== null,
      refetchInterval: ({ state }) =>
        state.data?.status === 'running' ? 2_000 : false,
    }),
  );
  const serverRun = useMutation(orpc.imports.run.mutationOptions());
  const template = useMutation(
    orpc.imports.template.mutationOptions({
      onSuccess: (file) => {
        downloadFile(
          new File([file.content], file.fileName, { type: 'text/csv' }),
        );
      },
    }),
  );
  const failedRows = useMutation(
    orpc.imports.failedRows.mutationOptions({
      onSuccess: (file) => {
        downloadFile(
          new File([file.content], file.fileName, { type: 'text/csv' }),
        );
      },
    }),
  );

  const accept = (file: File | undefined) => {
    if (file === undefined) return;
    setFileName(file.name);
    setImportedCount(null);
    serverRun.reset();
    void file.text().then((text) => {
      const parsed = parseCsv(text);
      setCsvText(text);
      setRows(parsed);
      setMapping(mapColumnsToFields(parsed[0] ?? [], fields));
    });
  };

  const reset = () => {
    setRows([]);
    setMapping({});
    setImportedCount(null);
    setFileName(null);
    setCsvText(null);
    serverRun.reset();
  };

  const run = async () => {
    if (objectName !== null && csvText !== null && fileName !== null) {
      try {
        const job = await serverRun.mutateAsync({
          objectName,
          fileName,
          csv: serializeCsv(rows),
          duplicateMode,
        });
        void queryClient.invalidateQueries({ queryKey: orpc.imports.key() });
        await queryClient.invalidateQueries({ queryKey: orpc.records.key() });
        if (job.status === 'failed') {
          toast.error(
            'Import failed. No rows were saved; download the failed file to retry.',
          );
        } else {
          toast.success(
            `Imported ${job.createdCount + job.updatedCount} rows; ${job.failedCount} failed`,
          );
        }
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : 'Import failed. Your file is still available to retry.',
        );
      }
      return;
    }

    let imported = 0;
    for (const row of rows.slice(1)) {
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
        // The generic importer retains its original best-effort behavior.
      }
    }
    setImportedCount(imported);
    toast.success(`Imported ${imported} rows`);
  };

  return {
    header: rows[0] ?? [],
    dataRows: rows.slice(1),
    mapping,
    fileName,
    importedCount,
    isServerImport: objectName !== null,
    isPending:
      objectName === null ? createRecord.isPending : serverRun.isPending,
    duplicateMode,
    setDuplicateMode,
    job: selectImportJob(
      csvText === null ? latest.data : undefined,
      serverRun.data,
    ),
    accept,
    reset,
    run,
    downloadTemplate: () => {
      if (objectName !== null) template.mutate({ objectName });
    },
    downloadFailedRows: (jobId: string) => failedRows.mutate({ jobId }),
    isDownloading: failedRows.isPending || template.isPending,
    setColumnField: (index: number, fieldName: string) =>
      setMapping((previous) => ({ ...previous, [index]: fieldName })),
  };
};
