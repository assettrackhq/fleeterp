import type {
  FieldMetadata,
  ObjectMetadata,
  ViewSort,
} from '@fleeterp/contracts';
import { PlusIcon, SearchIcon, UploadIcon } from 'lucide-react';
import { inSentence } from '@/modules/object-metadata/utils/inSentence';
import { Button } from '@/ui/input/button';
import { Input } from '@/ui/input/input';
import {
  ExportButton,
  type ExportOptions,
} from '../../../import-export/components/ExportButton';
import { RecordSortMenu } from '../../record-sort/RecordSortMenu';
import type { RecordLayout } from '../recordIndexSearchSchema';
import { RecordColumnsMenu } from './RecordColumnsMenu';
import { RecordLayoutSwitch } from './RecordLayoutSwitch';

export type RecordIndexToolbarProps = {
  object: ObjectMetadata;
  search: string;
  sorts: ViewSort[];
  sortableFields: FieldMetadata[];
  hiddenFieldNames: string[];
  layout: RecordLayout;
  canGroup: boolean;
  canCreate: boolean;
  onSearchChange: (search: string) => void;
  onSortsChange: (sorts: ViewSort[]) => void;
  onToggleField: (fieldName: string) => void;
  onLayoutChange: (layout: RecordLayout) => void;
  onCreate: () => void;
  onImport: () => void;
  onExport: (options: ExportOptions) => Promise<File>;
};

export const RecordIndexToolbar = ({
  object,
  search,
  sorts,
  sortableFields,
  hiddenFieldNames,
  layout,
  canGroup,
  canCreate,
  onSearchChange,
  onSortsChange,
  onToggleField,
  onLayoutChange,
  onCreate,
  onImport,
  onExport,
}: RecordIndexToolbarProps) => (
  // Wraps rather than scrolls: these are six controls of different importance,
  // and a row that scrolls hides the ones on the right from anyone who does not
  // know they are there. On a phone the search takes the first line to itself.
  <div className="flex flex-wrap items-center gap-2">
    <div className="relative w-full min-w-40 sm:w-auto sm:max-w-xs sm:flex-1">
      <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        className="pl-8"
        onChange={(event) => onSearchChange(event.target.value)}
        placeholder={`Search ${inSentence(object.labelPlural)}…`}
        value={search}
      />
    </div>

    <RecordSortMenu
      fields={sortableFields}
      onChange={onSortsChange}
      sorts={sorts}
    />

    <RecordColumnsMenu
      fields={sortableFields}
      hiddenFieldNames={hiddenFieldNames}
      onToggle={onToggleField}
    />

    {canCreate && (
      <Button
        aria-label="Import CSV"
        onClick={onImport}
        size="sm"
        variant="ghost"
      >
        <UploadIcon className="size-4" />
        <span className="hidden sm:inline">Import</span>
      </Button>
    )}

    <ExportButton onExport={onExport} />

    <div className="hidden flex-1 sm:block" />

    {canGroup && (
      <RecordLayoutSwitch layout={layout} onChange={onLayoutChange} />
    )}

    {canCreate && (
      <Button onClick={onCreate} size="sm">
        <PlusIcon className="size-4" />
        New {inSentence(object.labelSingular)}
      </Button>
    )}
  </div>
);
