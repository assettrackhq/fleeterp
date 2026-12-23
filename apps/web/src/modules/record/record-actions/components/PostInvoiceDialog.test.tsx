import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PostInvoiceDialog } from './PostInvoiceDialog';

const MESSAGE =
  'Choose the company currency and tax under Settings → Company profile before raising documents.';

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  useMutation: () => ({
    error: new Error(MESSAGE),
    isPending: false,
    mutate: vi.fn(),
  }),
}));

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    search,
  }: {
    children: ReactNode;
    to: string;
    search: { tab: string };
  }) => <a href={`${to}?tab=${search.tab}`}>{children}</a>,
}));

// Portals are empty in server rendering, not relevant to this file's contract.
vi.mock('@/ui/overlay/dialog', async () => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  );
  return {
    Dialog: Wrapper,
    DialogContent: Wrapper,
    DialogDescription: Wrapper,
    DialogFooter: Wrapper,
    DialogHeader: Wrapper,
    DialogTitle: Wrapper,
  };
});

describe('PostInvoiceDialog', () => {
  it('shows the returned billing error and a link to company settings', () => {
    const html = renderToStaticMarkup(
      <PostInvoiceDialog
        objectName="invoices"
        onOpenChange={vi.fn()}
        recordId="invoice-1"
      />,
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain(MESSAGE);
    expect(html).toContain('Open company settings');
    expect(html).toContain('href="/settings?tab=general"');
    expect(html).toContain('Post invoice');
  });
});
