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
  <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
    {GROUPS.map((group) => (
      <fieldset className="divide-y divide-border" key={group.label}>
        <legend className="mb-2 text-label font-semibold text-foreground">
          {group.label}
        </legend>
        {group.capabilities.map(({ key, description }) => (
          <div
            className="flex min-h-row items-start gap-3 py-2 text-label"
            key={key}
          >
            <label className="min-w-0 flex-1" htmlFor={`capability-${key}`}>
              {description}
            </label>
            <Switch
              checked={draft.permissions.includes(key)}
              className="mt-0.5"
              disabled={isReadOnly}
              id={`capability-${key}`}
              onCheckedChange={(isOn) =>
                onChange(toggleCapability(draft, key, isOn))
              }
            />
          </div>
        ))}
      </fieldset>
    ))}
  </div>
);
