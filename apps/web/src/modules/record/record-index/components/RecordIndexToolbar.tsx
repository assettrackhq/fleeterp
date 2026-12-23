import type {
  FieldMetadata,
  ObjectMetadata,
  ViewSort,
} from '@fleeterp/contracts';
import { SearchIcon, UploadIcon } from 'lucide-react';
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
  onImport,
  onExport,
}: RecordIndexToolbarProps) => (
  // Wraps rather than scrolls: search stays first and the less frequent list
  // controls follow it, including on a phone where every action must remain
  // visible rather than disappearing into a horizontal scroller.
  <div className="flex flex-wrap items-center gap-2">
    <div className="relative w-full min-w-0 sm:w-72 sm:flex-1 lg:max-w-sm">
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
        variant="outline"
      >
        <UploadIcon />
        <span className="hidden sm:inline">Import</span>
      </Button>
    )}

    <ExportButton onExport={onExport} />

    <div className="hidden flex-1 sm:block" />

    {canGroup && (
      <RecordLayoutSwitch layout={layout} onChange={onLayoutChange} />
    )}
  </div>
);
