import type { Member } from '@fleeterp/contracts';
import { EllipsisIcon } from 'lucide-react';
import { Badge } from '@/ui/data-display/badge';
import { ToneBadge } from '@/ui/data-display/toneBadge';
import { Button } from '@/ui/input/button';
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
  <tr className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 transition-colors hover:bg-muted/50 sm:table-row sm:gap-0 sm:p-0">
    <td className="min-w-0 flex-1 sm:h-row sm:table-cell sm:px-4 sm:py-2">
      <span className="block text-label font-medium">
        {member.name}
        {isSelf && (
          <span className="ml-1.5 text-caption text-muted-foreground">
            (you)
          </span>
        )}
      </span>
      <span className="block truncate text-caption text-muted-foreground">
        {member.email}
      </span>
    </td>
    <td className="order-4 w-full sm:table-cell sm:w-auto sm:px-3 sm:py-2">
      <span className="flex flex-wrap gap-1">
        {member.roleKeys.map((key) => (
          <Badge key={key} variant="outline">
            {roleLabels.get(key) ?? key}
          </Badge>
        ))}
      </span>
    </td>
    <td className="order-2 sm:table-cell sm:px-3 sm:py-2">
      <ToneBadge tone={member.isActive ? 'active' : 'inactive'}>
        {member.isActive ? 'Active' : 'Inactive'}
      </ToneBadge>
    </td>
    <td className="order-3 text-right sm:table-cell sm:px-4 sm:py-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label={`Actions for ${member.name}`}
            size="icon-sm"
            variant="ghost"
          >
            <EllipsisIcon />
          </Button>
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
