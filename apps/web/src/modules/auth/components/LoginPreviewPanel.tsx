import {
  BuildingComplexIcon,
  ClipboardListIcon,
  CreditCardIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  TruckIcon,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { Badge } from '@/ui/data-display/badge';

/**
 * What the product is, beside the form that opens it.
 *
 * Decorative on purpose: it names the screens waiting on the other side and
 * carries no live data, so the sign-in page renders with no session and no
 * request. The list is written here rather than read from the catalogue for
 * the same reason — the catalogue needs a workspace, and there isn't one yet.
 *
 * Its padding, radii and type are the card's, mirrored: the two columns are the
 * same object seen twice, and a panel half a step off reads as a misalignment
 * rather than as a style.
 */
const PAGES = [
  { label: 'Dashboard', icon: LayoutDashboardIcon, isLanding: true },
  { label: 'Customers', icon: BuildingComplexIcon, isLanding: false },
  { label: 'Assets', icon: TruckIcon, isLanding: false },
  { label: 'Job forms', icon: ClipboardListIcon, isLanding: false },
  { label: 'SIM cards', icon: CreditCardIcon, isLanding: false },
  { label: 'Reports', icon: FileTextIcon, isLanding: false },
];

export const LoginPreviewPanel = () => (
  <section className="hidden rounded-3xl border border-sidebar-border bg-sidebar px-6 py-6 text-sidebar-foreground shadow-xl sm:px-8 lg:flex">
    <div className="flex w-full flex-col justify-center gap-8">
      <div className="space-y-4">
        <Badge className="rounded-full border-0 bg-sidebar-primary px-3 py-1 text-sidebar-primary-foreground">
          Part of the Fleet suite
        </Badge>
        <p className="max-w-lg text-2xl font-semibold leading-tight tracking-tight">
          Fleet operations, in one place.
        </p>
        <p className="max-w-md text-sm text-sidebar-foreground/70">
          The customers, the devices in the field, the forms that put them
          there, and the SIM cards that keep them online.
        </p>
      </div>

      <div className="rounded-2xl border border-sidebar-border bg-sidebar-accent/45 p-4">
        <div className="space-y-2">
          {PAGES.map((page) => (
            <div
              className={cn(
                'flex items-center justify-between rounded-lg border px-4 py-2.5',
                page.isLanding
                  ? 'border-sidebar-primary/45 bg-sidebar-primary/10'
                  : 'border-sidebar-border bg-sidebar/65 text-sidebar-foreground/70',
              )}
              key={page.label}
            >
              <span className="flex items-center gap-3">
                <page.icon className="size-4" />
                <span className="text-sm font-medium">{page.label}</span>
              </span>
              {page.isLanding && (
                <Badge className="rounded-full border-0 bg-sidebar-primary text-sidebar-primary-foreground">
                  Opens here
                </Badge>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  </section>
);
