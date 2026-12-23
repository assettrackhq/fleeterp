import {
  type ObjectMetadata,
  RECORD_ACTION_LABELS,
  RECORD_ACTIONS,
  type RecordAction,
} from '@fleeterp/contracts';
import { RotateCcwIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { resolveLucideIcon } from '@/ui/data-display/lucideIcon';
import { Button } from '@/ui/input/button';
import { Checkbox } from '@/ui/input/checkbox';
import {
  effectiveActions,
  type RoleDraft,
  resetObject,
  toggleDefaultAction,
  toggleObjectAction,
} from '../utils/roleDraft';

export type ObjectPermissionMatrixProps = {
  draft: RoleDraft;
  objects: ObjectMetadata[];
  isReadOnly: boolean;
  onChange: (draft: RoleDraft) => void;
};

const ActionCells = ({
  actions,
  label,
  isReadOnly,
  onToggle,
}: {
  actions: readonly RecordAction[];
  label: string;
  isReadOnly: boolean;
  onToggle: (action: RecordAction, isOn: boolean) => void;
}) =>
  RECORD_ACTIONS.map((action) => (
    <td className="h-row px-3 py-2 text-center" key={action}>
      <Checkbox
        aria-label={`${RECORD_ACTION_LABELS[action]} ${label}`}
        checked={actions.includes(action)}
        disabled={isReadOnly}
        onCheckedChange={(checked) => onToggle(action, checked === true)}
      />
    </td>
  ));

/**
 * Record access as Twenty draws it: a row for every object, a column per
 * action, and a first row that is the default the others inherit. A row that
 * departs from the default is marked, and can be put back in one click.
 */
export const ObjectPermissionMatrix = ({
  draft,
  objects,
  isReadOnly,
  onChange,
}: ObjectPermissionMatrixProps) => (
  <div className="-m-4 overflow-x-auto sm:-m-5">
    <table className="w-full min-w-[32rem] text-label">
      <thead>
        <tr className="border-b border-border bg-muted text-caption text-muted-foreground">
          <th className="h-row px-4 text-left font-medium sm:px-5">Object</th>
          {RECORD_ACTIONS.map((action) => (
            <th className="h-row w-16 px-3 font-medium" key={action}>
              {RECORD_ACTION_LABELS[action]}
            </th>
          ))}
          <th className="w-12 px-2" />
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        <tr className="bg-muted">
          <td className="px-4 py-2 font-medium sm:px-5">
            All objects
            <span className="block text-caption font-normal text-muted-foreground">
              The default for every object below
            </span>
          </td>
          <ActionCells
            actions={draft.recordActions}
            isReadOnly={isReadOnly}
            label="all objects"
            onToggle={(action, isOn) =>
              onChange(toggleDefaultAction(draft, action, isOn))
            }
          />
          <td />
        </tr>
        {objects.map((object) => {
          const Icon = resolveLucideIcon(object.icon);
          const isOverridden = object.namePlural in draft.overrides;

          return (
            <tr
              className={cn(isOverridden && 'bg-accent/5')}
              key={object.namePlural}
            >
              <td className="px-4 py-2 sm:px-5">
                <span className="flex items-center gap-2">
                  <Icon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="truncate">{object.labelPlural}</span>
                  {isOverridden && (
                    <span className="text-caption text-accent">Custom</span>
                  )}
                </span>
              </td>
              <ActionCells
                actions={effectiveActions(draft, object.namePlural)}
                isReadOnly={isReadOnly}
                label={object.labelPlural}
                onToggle={(action, isOn) =>
                  onChange(
                    toggleObjectAction(draft, object.namePlural, action, isOn),
                  )
                }
              />
              <td className="px-2 text-center">
                {isOverridden && !isReadOnly && (
                  <Button
                    aria-label={`Reset ${object.labelPlural} to the default`}
                    onClick={() =>
                      onChange(resetObject(draft, object.namePlural))
                    }
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                  >
                    <RotateCcwIcon />
                  </Button>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);
