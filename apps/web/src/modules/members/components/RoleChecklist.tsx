import type { Role } from '@fleeterp/contracts';
import { Checkbox } from '@/ui/input/checkbox';

export type RoleChecklistProps = {
  roles: Role[];
  value: string[];
  onChange: (roleKeys: string[]) => void;
};

/** Several roles, not one: a person who does more than their colleagues holds a second role rather than a private permission list. */
export const RoleChecklist = ({
  roles,
  value,
  onChange,
}: RoleChecklistProps) => (
  <ul className="max-h-56 space-y-2 overflow-y-auto rounded-md border border-border p-3">
    {roles.map((role) => (
      <li key={role.key}>
        <div className="flex items-start gap-3 text-sm">
          <Checkbox
            checked={value.includes(role.key)}
            className="mt-0.5"
            id={`role-${role.key}`}
            onCheckedChange={(checked) =>
              onChange(
                checked === true
                  ? [...value, role.key]
                  : value.filter((key) => key !== role.key),
              )
            }
          />
          <label className="min-w-0 flex-1" htmlFor={`role-${role.key}`}>
            <span className="font-medium">{role.label}</span>
            {role.description !== null && (
              <span className="block text-xs text-muted-foreground">
                {role.description}
              </span>
            )}
          </label>
        </div>
      </li>
    ))}
  </ul>
);
