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
  <ul className="max-h-64 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-background px-3">
    {roles.map((role) => (
      <li key={role.key}>
        <div className="flex min-h-row items-start gap-3 py-2 text-label">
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
              <span className="block text-caption text-muted-foreground">
                {role.description}
              </span>
            )}
          </label>
        </div>
      </li>
    ))}
  </ul>
);
