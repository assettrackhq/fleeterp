import { objectMetadataSchema } from '@fleeterp/contracts';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { MenuSection } from './MenuSection';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
}));
vi.mock('@/modules/permissions/hooks/usePermission', () => ({
  useSession: () => ({ permissions: ['jobForm.myJobs'] }),
}));

const jobForms = objectMetadataSchema.parse({
  id: '00000000-0000-4000-8000-000000000081',
  nameSingular: 'jobForm',
  namePlural: 'job-forms',
  labelSingular: 'Job form',
  labelPlural: 'Job forms',
  description: null,
  icon: 'ClipboardList',
  isSystem: false,
  isActive: true,
  showInMenu: true,
  menuGroup: 'records',
  menuParent: null,
  labelIdentifierFieldName: 'recordNumber',
  recordNumberPattern: null,
  fields: [],
});

describe('My jobs navigation', () => {
  it('offers My jobs in Operations with its dedicated permission', () => {
    const html = renderToStaticMarkup(
      <MenuSection
        isCollapsed={false}
        label="Operations"
        objects={[jobForms]}
      />,
    );
    expect(html).toContain('My jobs');
    expect(html).toContain('/my-jobs');
  });
});
