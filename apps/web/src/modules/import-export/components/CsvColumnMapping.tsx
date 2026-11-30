import type { FieldMetadata } from '@fleeterp/contracts';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ui/input/select';
import { SKIP } from '../utils/csvMapping';

const PREVIEW_ROWS = 3;

/**
 * One row per column in the file: what the header says, the first few values
 * under it, and the field it will be written to.
 */
export const CsvColumnMapping = ({
  header,
  dataRows,
  fields,
  mapping,
  onChange,
}: {
  header: string[];
  dataRows: string[][];
  fields: FieldMetadata[];
  mapping: Record<number, string>;
  onChange: (index: number, fieldName: string) => void;
}) => (
  <div className="space-y-2">
    <p className="text-xs text-muted-foreground">
      {dataRows.length} rows · map each column to a field
    </p>

    <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
      {header.map((column, index) => (
        <div
          className="flex items-center gap-2"
          key={`${column}-${index.toString()}`}
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{column}</p>
            <p className="truncate text-xs text-muted-foreground">
              {dataRows
                .slice(0, PREVIEW_ROWS)
                .map((row) => row[index] ?? '')
                .filter((value) => value !== '')
                .join(' · ')}
            </p>
          </div>

          <Select
            onValueChange={(value) => onChange(index, value)}
            value={mapping[index] ?? SKIP}
          >
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SKIP}>Skip</SelectItem>
              {fields.map((field) => (
                <SelectItem key={field.id} value={field.name}>
                  {field.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ))}
    </div>
  </div>
);
