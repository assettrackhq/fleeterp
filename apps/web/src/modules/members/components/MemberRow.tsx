import type { Member } from '@fleeterp/contracts';
import { EllipsisIcon } from 'lucide-react';
import { Badge } from '@/ui/data-display/badge';
import { ToneBadge } from '@/ui/data-display/toneBadge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/ui/overlay/dropdownMenu';

export type MemberRowProps = {
  member: Member;
  roleLabels: Map<string, string>;
  isSelf: boolean;
  onEdit: () => void;
  onChangePassword: () => void;
  onSetActive: (isActive: boolean) => void;
};

/** One person: who they are, what they hold, and the legacy row menu. */
export const MemberRow = ({
  member,
  roleLabels,
  isSelf,
  onEdit,
  onChangePassword,
  onSetActive,
}: MemberRowProps) => (
  <tr>
    <td className="py-3 pr-3">
      <span className="block text-sm font-medium">
        {member.name}
        {isSelf && (
          <span className="ml-1.5 text-xs text-muted-foreground">(you)</span>
        )}
      </span>
      <span className="block truncate text-xs text-muted-foreground">
        {member.email}
      </span>
    </td>
    <td className="px-3 py-3">
      <span className="flex flex-wrap gap-1">
        {member.roleKeys.map((key) => (
          <Badge key={key} variant="outline">
            {roleLabels.get(key) ?? key}
          </Badge>
        ))}
      </span>
    </td>
    <td className="px-3 py-3">
      <ToneBadge tone={member.isActive ? 'active' : 'inactive'}>
        {member.isActive ? 'Active' : 'Inactive'}
      </ToneBadge>
    </td>
    <td className="py-3 pl-3 text-right">
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`Actions for ${member.name}`}
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <EllipsisIcon className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onEdit}>Edit</DropdownMenuItem>
          <DropdownMenuItem onSelect={onChangePassword}>
            Change password
          </DropdownMenuItem>
          {!isSelf && (
            <DropdownMenuItem onSelect={() => onSetActive(!member.isActive)}>
              {member.isActive ? 'Deactivate' : 'Reactivate'}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </td>
  </tr>
);
