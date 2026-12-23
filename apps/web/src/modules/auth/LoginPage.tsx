import { AppearanceControls } from '../theme/components/AppearanceControls';
import { LoginPreviewPanel } from './components/LoginPreviewPanel';
import { SignInForm } from './components/SignInForm';

/**
 * The sign-in screen, built like FleetTAB's: the product on the left in the
 * sidebar's colour, the form on the right, and the appearance controls in the
 * corner. Two columns on a desktop, the form alone on a phone — the panel is
 * the half that carries no information the user needs to sign in.
 *
 * Both columns are drawn on the application's own scale rather than the one-off
 * sizes the layout arrived with. Radii step 24 → 16 → 10 inwards and every one
 * of them is `--radius` plus an offset, so the accent is not the only thing a
 * single number moves; the headings are the 20px page title and the one display
 * step above it, not a 36px heading that exists on no other screen. A sign-in
 * page that sets its own type and corners is the first thing anyone sees, and
 * the one screen that then looks like a different product.
 */
export const LoginPage = ({ redirect }: { redirect: string | undefined }) => (
  <div className="relative min-h-dvh overflow-y-auto bg-background text-foreground">
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div className="absolute inset-x-0 top-0 h-64 bg-[linear-gradient(180deg,color-mix(in_oklch,var(--sidebar)_86%,transparent),transparent)]" />
      <div className="absolute -left-24 top-14 size-80 rounded-full bg-accent/10 blur-3xl" />
      <div className="absolute right-0 top-1/3 size-80 rounded-full bg-chart-1/10 blur-3xl" />
    </div>

    <div className="relative mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex justify-end pb-6">
        <AppearanceControls className="rounded-full border border-border/70 bg-background/85 px-2 py-1 shadow-sm backdrop-blur" />
      </div>

      <div className="flex flex-1 items-center">
        <div className="grid w-full items-center gap-6 lg:grid-cols-2">
          <LoginPreviewPanel />

          <section className="rounded-3xl border border-border/70 bg-card/95 shadow-xl backdrop-blur-sm">
            <header className="space-y-2 border-b border-border/60 px-6 py-6 sm:px-8">
              <div className="flex items-center gap-3">
                <img alt="" className="size-9" src="/favicon.svg" />
                <div>
                  <p className="text-base font-semibold tracking-tight">
                    FleetERP
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Fleet operations
                  </p>
                </div>
              </div>
              <h1 className="text-title font-serif font-semibold tracking-tight">
                Sign in
              </h1>
              <p className="text-sm text-muted-foreground">
                Accounts are created by an administrator.
              </p>
            </header>

            <div className="space-y-4 px-6 py-6 sm:px-8">
              <SignInForm redirect={redirect} />

              <p className="text-xs text-muted-foreground">
                Lost your password? Ask a workspace administrator to reset it.
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  </div>
);
