import { useQuery } from '@tanstack/react-query';
import { ChevronsUpDownIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { orpc } from '@/lib/orpc';
import { inSentence } from '@/modules/object-metadata/utils/inSentence';
import { recordLabel } from '@/modules/object-metadata/utils/recordLabel';
import { RecordPicker } from '@/modules/record-picker/RecordPicker';
import { Button } from '@/ui/input/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/ui/overlay/popover';
import { useObjectCatalogue } from '../../object-metadata/hooks/useObjectCatalogue';

export type ReportScopePickerProps = {
  objectName: string;
  label: string;
  value: string | undefined;
  onChange: (scopeId: string | undefined) => void;
};

/**
 * Which record a scoped report is being read for.
 *
 * The chosen id lives in the URL, so the name has to be recoverable from it
 * alone — somebody opening a link to one customer's audit never touched the
 * picker. That is the one read here: the record the id names.
 */
export const ReportScopePicker = ({
  objectName,
  label,
  value,
  onChange,
}: ReportScopePickerProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const objects = useObjectCatalogue();
  const object = objects.find(
    (candidate) => candidate.namePlural === objectName,
  );

  const { data: record } = useQuery({
    ...orpc.records.get.queryOptions({
      input: { objectName, recordId: value ?? '' },
    }),
    enabled: value !== undefined,
  });

  return (
    <div className="flex w-full min-w-0 items-center gap-1 sm:w-auto">
      <Popover onOpenChange={setIsOpen} open={isOpen}>
        <PopoverTrigger asChild>
          <Button
            className="min-w-0 flex-1 justify-between font-normal sm:w-56 sm:flex-none"
            size="sm"
            variant="outline"
          >
            <span className="truncate">
              {value === undefined || object === undefined ? (
                <span className="text-muted-foreground">{`All ${inSentence(label)}s`}</span>
              ) : (
                recordLabel(object, record, '…')
              )}
            </span>
            <ChevronsUpDownIcon className="opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[min(20rem,var(--radix-popover-content-available-width))] p-0">
          <RecordPicker
            objectName={objectName}
            onSelect={(option) => {
              onChange(option.id);
              setIsOpen(false);
            }}
            placeholder={`Search ${inSentence(label)}…`}
            selectedIds={value === undefined ? [] : [value]}
          />
        </PopoverContent>
      </Popover>

      {value !== undefined && (
        <Button
          aria-label={`Clear ${inSentence(label)}`}
          onClick={() => onChange(undefined)}
          size="icon-sm"
          variant="outline"
        >
          <XIcon />
        </Button>
      )}
    </div>
  );
};
