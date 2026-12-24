import type { Capability, RecordAction } from '@fleeterp/contracts';

/**
 * The roles a new workspace starts with: Admin, plus the six the legacy system
 * names.
 *
 * The legacy roles grant nothing — every user's permissions were picked by
 * hand — so what each one allows here is v2's reading of what its holders had
 * in common, widened to what the job plainly needs: a technician who may edit a
 * job form has to be able to pick its asset. A workspace edits them from
 * Settings → Roles; these are only where it starts.
 */
export type DefaultRole = {
  key: string;
  label: string;
  description: string;
  hasFullAccess?: boolean;
  permissions: Capability[];
  recordActions: RecordAction[];
  objects?: Record<string, RecordAction[]>;
};

export const ADMIN_ROLE_KEY = 'admin';

const READ: RecordAction[] = ['read'];
const EDIT: RecordAction[] = ['read', 'create', 'update'];
// A payment recorded by mistake is deleted, which reopens the invoice.
const MANAGE: RecordAction[] = ['read', 'create', 'update', 'delete'];

const grant = (actions: RecordAction[], ...objectNames: string[]) =>
  Object.fromEntries(objectNames.map((name) => [name, actions]));

// A document and its lines are granted together: a quotation you may edit and
// whose lines you may not is a form with a dead grid in it.
const withLines = (...documents: string[]) =>
  documents.flatMap((document) => [document, `${document.slice(0, -1)}-lines`]);

const CUSTOMERS = ['customers', 'customer-contacts', 'customer-divisions'];
const ASSET_LOOKUPS = ['asset-names', 'asset-locations', 'asset-types'];
// What a price is read from: whoever edits a price reads the levels.
const PRICING = ['products', 'product-prices'];
const SIM_CARDS = [
  'sim-cards',
  'sim-card-receives',
  'sim-card-activations',
  'sim-card-deactivations',
];

export const DEFAULT_ROLES: DefaultRole[] = [
  {
    key: ADMIN_ROLE_KEY,
    label: 'Admin',
    description:
      'Every permission on every object. The workspace always keeps one active member with it.',
    hasFullAccess: true,
    permissions: [],
    recordActions: [],
  },
  {
    key: 'adminSales',
    label: 'Admin Sales',
    description:
      'Quotes the work and books it: customers, quotations, job forms.',
    // Legacy: job-form.export and sim-card-on-asset.export.
    permissions: [
      'jobForm.readAll',
      'jobForm.myJobs',
      'jobForm.assign',
      'jobForm.changeStatus',
      'jobForm.print',
      'record.export',
    ],
    recordActions: READ,
    objects: grant(
      EDIT,
      ...CUSTOMERS,
      ...withLines('quotations'),
      'job-forms',
      'job-form-devices',
    ),
  },
  {
    key: 'adminBilling',
    label: 'Admin Billing',
    description:
      'Keeps customers, assets, contracts, subscriptions and SIM cards current.',
    permissions: [
      'sales.convert',
      'simCard.post',
      'jobForm.readAll',
      'jobForm.myJobs',
      'jobForm.changeStatus',
    ],
    recordActions: READ,
    objects: grant(
      EDIT,
      ...CUSTOMERS,
      'assets',
      ...withLines('contracts', 'subscriptions', 'quotations', 'invoices'),
      ...SIM_CARDS,
    ),
  },
  {
    key: 'accountBilling',
    label: 'Account Billing',
    description:
      'Raises and posts invoices and credit notes and runs subscription billing.',
    permissions: [
      'sales.convert',
      'sales.post',
      'sales.run',
      'simCard.sendRequest',
      'report.read',
      'record.export',
    ],
    recordActions: READ,
    objects: grant(
      EDIT,
      ...CUSTOMERS,
      ...PRICING,
      ...withLines(
        'quotations',
        'invoices',
        'contracts',
        'subscriptions',
        'credit-notes',
      ),
    ),
  },
  {
    key: 'accounting',
    label: 'Accounting',
    description:
      'Commits money: posts invoices and credit notes and records payments.',
    permissions: [
      'sales.convert',
      'sales.post',
      'sales.pay',
      'sales.run',
      'report.read',
      'record.export',
    ],
    recordActions: READ,
    objects: {
      ...grant(
        EDIT,
        ...CUSTOMERS,
        ...withLines('quotations', 'invoices', 'contracts', 'credit-notes'),
      ),
      ...grant(MANAGE, 'payments'),
    },
  },
  {
    key: 'systemSupport',
    label: 'System Support',
    description: 'Keeps the trackers and SIM cards working.',
    permissions: [
      'jobForm.readAll',
      'jobForm.myJobs',
      'jobForm.changeStatus',
      'jobForm.print',
    ],
    recordActions: [],
    objects: {
      ...grant(
        READ,
        ...CUSTOMERS,
        ...ASSET_LOOKUPS,
        'task-types',
        ...SIM_CARDS,
      ),
      ...grant(
        ['read', 'update'],
        'customers',
        'assets',
        'job-forms',
        'job-form-devices',
      ),
    },
  },
  {
    key: 'technician',
    label: 'Technician',
    description: 'Completes only assigned job forms in the field.',
    permissions: ['jobForm.complete', 'jobForm.changeStatus', 'jobForm.myJobs'],
    recordActions: [],
    objects: {
      ...grant(
        READ,
        ...CUSTOMERS,
        'assets',
        ...ASSET_LOOKUPS,
        'task-types',
        'sim-cards',
      ),
      ...grant(EDIT, 'job-forms', 'job-form-devices'),
    },
  },
];
