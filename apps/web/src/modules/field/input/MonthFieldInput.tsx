import { format } from 'date-fns';
import {
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  XIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/ui/input/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/ui/overlay/popover';
import type { FieldInputProps } from '../types';
import { formatMonth } from '../utils/format';
import { asString } from '../utils/valueGuards';

const MONTH_LABELS = Array.from({ length: 12 }, (_, index) =>
  format(new Date(2000, index, 1), 'MMM'),
);

const monthValue = (year: number, index: number): string =>
  `${year}-${String(index + 1).padStart(2, '0')}`;

/**
 * A month and a year, picked in one gesture — the legacy "Add Billing Period"
 * control laid out as a year and a grid of months.
 *
 * The native `type="month"` input would be the first choice, as it is for
 * DATE, but Safari and Firefox render it as a plain text box.
 */
export const MonthFieldInput = ({
  field,
  value,
  onChange,
  onCommit,
  isReadOnly,
}: FieldInputProps) => {
  const month = asString(value);
  const [isOpen, setIsOpen] = useState(false);
  const [year, setYear] = useState(() =>
    Number((month ?? new Date().toISOString()).slice(0, 4)),
  );

  const pick = (next: string | null) => {
    onChange(next);
    setIsOpen(false);
    onCommit(next);
  };

  return (
    <Popover onOpenChange={setIsOpen} open={isOpen}>
      <div className="flex items-center gap-1">
        <PopoverTrigger asChild>
          <Button
            className="flex-1 justify-between font-normal tabular-nums"
            disabled={isReadOnly}
            variant="outline"
          >
            {month === null ? (
              <span className="text-muted-foreground">Select month</span>
            ) : (
              formatMonth(month)
            )}
            <CalendarIcon className="opacity-50" />
          </Button>
        </PopoverTrigger>
        {month !== null && field.isNullable && !isReadOnly && (
          <Button
            aria-label="Clear"
            onClick={() => pick(null)}
            size="icon-sm"
            variant="ghost"
          >
            <XIcon />
          </Button>
        )}
      </div>
      <PopoverContent className="w-64">
        <div className="mb-2 flex items-center justify-between">
          <Button
            aria-label="Previous year"
            onClick={() => setYear(year - 1)}
            size="icon-sm"
            variant="ghost"
          >
            <ChevronLeftIcon />
          </Button>
          <span className="text-label font-medium tabular-nums">{year}</span>
          <Button
            aria-label="Next year"
            onClick={() => setYear(year + 1)}
            size="icon-sm"
            variant="ghost"
          >
            <ChevronRightIcon />
          </Button>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {MONTH_LABELS.map((label, index) => {
            const candidate = monthValue(year, index);

            return (
              <Button
                key={candidate}
                onClick={() => pick(candidate)}
                size="sm"
                variant={candidate === month ? 'default' : 'ghost'}
              >
                {label}
              </Button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
};
