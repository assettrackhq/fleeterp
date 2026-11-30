/**
 * The one or two letters that stand in for a name in a small square.
 *
 * Used for both the signed-in user and the workspace, because the same square
 * is drawn for both — and because a workspace square showing the product's
 * initials would be telling the tenant something they already know.
 */
export const nameInitials = (name: string): string =>
  name
    .split(' ')
    .filter((part) => part !== '')
    .map((part) => part.charAt(0).toUpperCase())
    .slice(0, 2)
    .join('');
