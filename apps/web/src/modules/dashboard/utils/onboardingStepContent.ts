import type { OnboardingStepKey } from '@fleeterp/contracts';

type ChecklistDestination =
  | { to: '/settings'; search: { tab: 'general' } }
  | { to: '/$objectSlug'; objectSlug: 'products' | 'customers' };

export const ONBOARDING_STEP_CONTENT: Record<
  OnboardingStepKey,
  { title: string; description: string } & ChecklistDestination
> = {
  company: {
    title: 'Add company details',
    description: 'Set the address and contact details your customers see.',
    to: '/settings',
    search: { tab: 'general' },
  },
  billing: {
    title: 'Choose currency and tax',
    description: 'Set the currency, tax name and default rate for invoices.',
    to: '/settings',
    search: { tab: 'general' },
  },
  branding: {
    title: 'Add a logo and bank details',
    description: 'Prepare the company branding and payment instructions.',
    to: '/settings',
    search: { tab: 'general' },
  },
  email: {
    title: 'Connect outgoing email',
    description: 'Add the account used to send invoices to customers.',
    to: '/settings',
    search: { tab: 'general' },
  },
  products: {
    title: 'Add products and prices',
    description: 'Create the services and prices you will invoice.',
    to: '/$objectSlug',
    objectSlug: 'products',
  },
  customer: {
    title: 'Add your first customer',
    description: 'Create the customer for your first invoice.',
    to: '/$objectSlug',
    objectSlug: 'customers',
  },
};
