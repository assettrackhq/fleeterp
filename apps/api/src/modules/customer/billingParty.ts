import { and, eq } from 'drizzle-orm';

import { db } from '#/db/client';
import { customer } from '#/db/schema/customer';

/** Who a document is addressed to, as the page prints it. */
export type BillingParty = {
  name: string;
  attention: string | null;
  address: string[];
  phone: string | null;
  email: string | null;
};

const present = (lines: (string | null)[]): string[] =>
  lines.filter((line): line is string => line !== null && line !== '');

/**
 * A customer as the head of a printed document names it: the business, its
 * address in lines, and the person to attend to it. A missing customer reads
 * as an empty block rather than an error — the print is still worth having.
 */
export const loadBillingParty = async (
  workspaceId: string,
  customerId: string,
): Promise<BillingParty> => {
  const [row] = await db
    .select()
    .from(customer)
    .where(
      and(eq(customer.workspaceId, workspaceId), eq(customer.id, customerId)),
    )
    .limit(1);

  if (row === undefined) {
    return { name: '', attention: null, address: [], phone: null, email: null };
  }

  const person = present([row.firstName, row.lastName]).join(' ');

  return {
    name: row.businessName,
    attention: person === '' ? null : person,
    address: present([
      row.address,
      row.address2,
      present([row.city, row.state, row.zip]).join(' '),
    ]),
    phone: row.phone,
    email: row.email,
  };
};
