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

describe('My jobs navigation', () => {
  it('offers My jobs in Records with its dedicated permission and no objects', () => {
    const html = renderToStaticMarkup(
      <MenuSection isCollapsed={false} label="Records" objects={[]} />,
    );
    expect(html).toContain('My jobs');
    expect(html).toContain('/my-jobs');
  });
});
