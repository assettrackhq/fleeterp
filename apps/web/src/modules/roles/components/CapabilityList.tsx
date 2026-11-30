import { CAPABILITIES, type Capability } from '@fleeterp/contracts';
import { Switch } from '@/ui/input/switch';
import { type RoleDraft, toggleCapability } from '../utils/roleDraft';

export type CapabilityListProps = {
  draft: RoleDraft;
  isReadOnly: boolean;
  onChange: (draft: RoleDraft) => void;
};

const GROUPS = Object.entries(CAPABILITIES).map(
  ([resource, { label, actions }]) => ({
    label,
    capabilities: Object.entries(actions).map(([action, description]) => ({
      key: `${resource}.${action}` as Capability,
      description,
    })),
  }),
);

/**
 * The verbs a record edit cannot express, one switch each, grouped the way the
 * legacy permission screen grouped its modules.
 */
export const CapabilityList = ({
  draft,
  isReadOnly,
  onChange,
}: CapabilityListProps) => (
  <div className="grid gap-5 sm:grid-cols-2">
    {GROUPS.map((group) => (
      <fieldset className="space-y-2" key={group.label}>
        <legend className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {group.label}
        </legend>
        {group.capabilities.map(({ key, description }) => (
          <div className="flex items-start gap-3 text-sm" key={key}>
            <Switch
              checked={draft.permissions.includes(key)}
              className="mt-0.5"
              disabled={isReadOnly}
              id={`capability-${key}`}
              onCheckedChange={(isOn) =>
                onChange(toggleCapability(draft, key, isOn))
              }
            />
            <label className="min-w-0 flex-1" htmlFor={`capability-${key}`}>
              {description}
            </label>
          </div>
        ))}
      </fieldset>
    ))}
  </div>
);
