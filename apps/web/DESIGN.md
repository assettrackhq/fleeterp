# Web interface rules

Read this file before changing a screen. It describes FleetERP as it is built:
a metadata-driven working tool for GPS-tracking and telematics service teams,
not a marketing site. Preserve the generic screens and compose the existing
primitives instead of making a local design system.

Every rule has a label:

- **Checked** — a command can inspect the source for the named import, token,
  class or pattern. A pull request should include a focused test for a new
  invariant; lint alone does not prove every checked rule.
- **Review** — a reviewer must judge the rendered result or wording. The
  screenshots required below are evidence, not a substitute for this review.

## 1. Screens and the shared kit

- **Checked — list:** use `RecordIndexPage` in
  `src/modules/record/record-index/RecordIndexPage.tsx` for object lists.
  **Example:** `/customers` and `/assets` both use the same component.
- **Checked — record:** use `RecordDetailPage` in
  `src/modules/record/record-detail/RecordDetailPage.tsx` for one object
  record. **Example:** an asset opens at `/$objectSlug/$recordId`, not a new
  asset-only route.
- **Checked — selected layout:** render list, board and phone layouts through
  `RecordIndexContent` in `src/modules/record/record-index/components/RecordIndexContent.tsx`.
  **Example:** a selected `board` layout renders `RecordBoard` when a grouping
  field exists.
- **Checked — button:** use the `Button` variants in
  `src/ui/input/button.tsx`: `default` for the main action, `outline` or
  `ghost` for secondary actions, and `destructive` for a destructive action.
  **Example:** `RecordCreateDialog` uses the default `Button` for “Create”.
- **Checked — field:** resolve a metadata field through
  `src/modules/field/registry.tsx`; use `Label` from
  `src/ui/input/label.tsx` with the supplied field `Input`.
  **Example:** `RecordCreateDialog` renders `getFieldTypeDefinition(field.type)`
  rather than adding a component per business field.
- **Checked — dialog:** compose `Dialog`, `DialogHeader`, `DialogTitle`,
  `DialogDescription`, `DialogContent` and `DialogFooter` from
  `src/ui/overlay/dialog.tsx`. **Example:** `RecordCreateDialog` is a scrollable,
  viewport-bounded form with “Cancel” and “Create” in its footer.
- **Checked — confirmation:** use `DeleteRecordsDialog` in
  `src/modules/record-mutations/components/DeleteRecordsDialog.tsx` for record
  deletion. **Example:** deleting one customer says that the record remains in
  the database and existing documents keep working.
- **Checked — status:** pass a contract `tone` to `ToneBadge` in
  `src/ui/data-display/toneBadge.tsx`; never send a CSS class from the API.
  **Example:** `tone="active"` renders the active tone from
  `status-tokens.css`, with the status label still readable as text.
- **Checked — overflow action:** use the menu primitives in
  `src/ui/overlay/dropdownMenu.tsx` for secondary record actions.
  **Example:** `RecordDetailPage` puts “Copy id” and “Delete” in its record
  actions menu.
- **Review — no second kit:** when a screen needs a new variation, extend the
  closest primitive under `src/ui` rather than recreating it locally.
  **Example:** a new record-delete hazard belongs in `DeleteRecordsDialog`, not
  a second hand-built confirmation in `RecordDetailPage`.

## 2. Colour and status

The semantic colour values live only in `src/styles/theme.css` and
`src/styles/status-tokens.css`; `src/styles/index.css` exposes them to
Tailwind. A solid `--primary` is the neutral primary action; `--accent` is the
independent brand colour used for links, focus, selection and charts. Neutral
hover and focus surfaces use `--muted` or `--sidebar-accent`.

- **Checked — surfaces and text:** use `bg-background`, `text-foreground`,
  `bg-card`, `text-card-foreground`, `bg-muted`, `text-muted-foreground`,
  `border-border`, `bg-primary`, `text-primary-foreground`, `bg-destructive`
  and `text-destructive-foreground` from `src/styles/theme.css` and
  `src/styles/index.css`. **Example:** `RecordTable` uses
  `border-border bg-card` around the grid. Do not put hex, `rgb()`, `oklch()`
  or Tailwind palette colours in a component.
- **Checked — status meaning:** use the eight named tones in
  `src/styles/status-tokens.css`: `active`, `done`, `progress`, `pending`,
  `danger`, `inactive`, `archived` and `neutral`. **Example:** an overdue
  invoice is `danger`; a completed job is `done`, not `active`.
- **Review — status is not colour alone:** `ToneBadge` in
  `src/ui/data-display/toneBadge.tsx` must contain a text label even when it
  also has a tint or icon. **Example:** show “Overdue”, not an unlabelled red
  dot on an invoice row.
- **Checked — charts:** take chart series in order from `--chart-1` through
  `--chart-5` in `src/styles/theme.css`, exposed by `src/styles/index.css`.
  **Example:** the installation bars in `InstallTrendChart` use
  `bg-accent`; adding multiple chart series uses `--chart-1`, then
  `--chart-2`, rather than local colour literals.
- **Review — both themes:** pair every foreground with its semantic surface
  and test the selected `ToneBadge` in light, soft and dark themes with an
  accent that has a light foreground.
  **Example:** the default `Button` uses `--primary-foreground`; graphite
  switches primary buttons to white-on-graphite in light mode.

## 3. Typography, spacing and shape

- **Checked — type:** use the fluid `text-micro` through `text-hero` tokens in
  `src/styles/theme.css` for new specialised sizes. Body copy uses bundled Inter
  with system sans fallbacks; `font-mono` uses bundled JetBrains Mono for
  identifiers and codes. Both are served from `/fonts/` under the SIL Open Font
  License, with source details in `public/fonts/README.md`. Lora is the optional
  heading font, followed by system serif fallbacks; no Lora file is downloaded.
  **Example:** `RecordIndexPage` uses `text-title font-serif font-semibold`.
  Retain `text-base` on phone inputs to prevent iOS focus zoom.
- **Checked — numeric alignment:** retain tabular figures from `body` in
  `src/styles/index.css` and the alignment helpers in
  `src/modules/record/record-table/alignment.ts`. **Example:** invoice amounts
  align as a numeric column while customer names stay left aligned.
- **Review — spacing and density:** use Tailwind's spacing scale rooted at
  `--spacing` in `src/styles/theme.css`; keep record lists dense and dialogs
  and settings forms readable. **Example:** `RecordIndexPage` uses `gap-3`
  between the header and list, while `RecordCreateDialog` uses `gap-4` between
  fields. Arbitrary dimensions such as `max-h-[60dvh]` are acceptable where a
  viewport constraint is the reason.
- **Checked — radii:** derive corners from `--radius` through the utilities
  mapped in `src/styles/index.css`; use `rounded-full` only for circular
  elements. **Example:** `RecordTable` uses `rounded-lg` for its bordered
  surface, not a new pixel radius.
- **Review — flat hierarchy:** separate record surfaces primarily with
  `border-border`, `bg-background` and `bg-card` from `theme.css`; reserve a
  shadow for an overlay. **Example:** `DialogContent` uses `shadow-lg`, while
  `RecordCardList` uses a border and background on each card.
- **Checked — motion and focus:** use existing transitions in primitives such
  as `Button` in `src/ui/input/button.tsx` and the collapsible animation tokens
  in `src/styles/index.css`; keep the global `:focus-visible` ring.
  **Example:** a button changes colour on hover and every keyboard-focused
  field retains the `var(--ring)` outline.

## 4. Loading, empty, error and permission states

- **Checked — loading:** use `Skeleton` from
  `src/ui/data-display/skeleton.tsx` while the page has no data; preserve the
  final layout rather than replacing a list with a spinner.
  **Example:** `RecordIndexContent` renders three full-width row skeletons
  while records are pending.
- **Checked — empty:** use `EmptyState` from
  `src/ui/feedback/emptyState.tsx` with a title, useful reason and an optional
  next action. **Example:** `RecordIndexContent` says “No assets match the
  current filters” for an empty filtered asset list.
- **Checked — recoverable list error:** use the route error component in
  `src/modules/record/record-index/components/RecordIndexError.tsx`, with
  `EmptyState` and a retry action. **Example:** a failed customer list says
  “This list could not be loaded” and offers “Try again”.
- **Checked — mutation outcome:** use `Toaster` from `src/ui/feedback/toaster.tsx`
  and the existing Sonner calls for saved, copied or failed actions.
  **Example:** `SignInForm` reports “Those credentials did not work” through
  `toast.error` without revealing whether the email or password was wrong.
- **Checked — no permission:** derive control visibility with `usePermission`
  or `useRecordPermissions` under `src/modules/permissions`; server rejection
  is still authoritative. **Example:** `RecordIndexPage` passes no delete
  handler when `canDelete` is false.
- **Review — unavailable whole view:** if a user may reach a route but not see
  its contents, use `EmptyState` from `src/ui/feedback/emptyState.tsx` and a
  plain explanation rather than a blank panel or a login error.
  **Example:** “You cannot view this report. Ask a workspace administrator for
  access.” This restriction must not replace `usePermission` on the action or
  `requirePermission` on the API.

## 5. Large lists and phones

- **Checked — thousands of rows:** keep `RecordTable` virtualised with
  `@tanstack/react-virtual`, cursor loading from `RecordIndexPage`, and row
  height agreement between `RecordTable.tsx` and `--record-table-row-height`
  in `src/styles/index.css`. **Example:** `ESTIMATED_ROW_HEIGHT` is 40, so
  scrolling toward 20,000 assets does not create thousands of DOM rows.
- **Checked — large phone lists:** preserve `RecordCardList` in
  `src/modules/record/record-cards/RecordCardList.tsx` and its virtualiser.
  **Example:** its virtualiser `count` is still `records.length` when only the
  visible cards are mounted, and `onReachEnd` prefetches the next page.
- **Checked — phone list switch:** keep width-based renderer selection in
  `RecordIndexContent` with `COMPACT_QUERY` from `src/lib/useMediaQuery.ts`.
  **Example:** below 768px a twelve-column asset list becomes cards carrying
  the record label and up to four visible field values.
- **Checked — phone navigation and forms:** preserve the responsive behavior
  of `AppShell` in `src/modules/navigation/AppShell.tsx` and `DialogContent` in
  `src/ui/overlay/dialog.tsx`. **Example:** at 375px the sidebar becomes the
  `MobileTopBar` drawer and `RecordCreateDialog` uses one field column.
- **Review — complete small-screen access:** every essential action and value
  must remain reachable through `RecordRowActions`, `RecordDetailPage` or the
  visible list controls without horizontal page scrolling.
  **Example:** phone users open the asset detail page to edit a value rather
  than trying to double-tap a virtualised table cell.
- **Review — readable hit targets and focus:** icon-only controls using
  `Button` must have an accessible name, and checkboxes such as those in
  `RecordCardList` retain their enlarged hit area. **Example:** the record
  actions button has `aria-label="Record actions"`; selecting a card must not
  accidentally open the record.

## 6. Words and messages

These strings are ordinary typed TypeScript in this codebase; do not add an
unrequested translation framework to enforce these rules.

- **Review — action labels:** a `Button` or menu command uses a specific verb
  in sentence case, without a trailing period. **Example:** `RecordCreateDialog`
  says “New customer” and “Create”; `DeleteRecordsDialog` says “Delete”, not
  “OK” or “Submit”.
- **Review — pending labels:** while the same action is running, name it and
  disable duplicate submission. **Example:** `DeleteRecordsDialog` changes
  “Delete” to “Deleting…” and disables its destructive `Button`.
- **Review — useful feedback:** messages in `EmptyState` and toast calls say
  what happened and what the user can do next; omit stacks, raw status codes,
  greetings, exclamation marks and decorative emoji.
  **Example:** `RecordIndexError` says what failed and offers “Try again”.
- **Review — domain wording:** use the object's metadata labels through
  `inSentence.ts` and `recordLabel.ts` in
  `src/modules/object-metadata/utils`. **Example:** “Delete 1 customer?” uses
  the customer object's singular label, while fleet objects keep their own
  names, such as asset, SIM card and installation job.
- **Checked — accessible names:** name a visually hidden or icon-only control
  in the primitive that renders it. **Example:** `DialogContent` gives its
  close control screen-reader text “Close”.

## 7. Reviewing a screen change

- **Review — preserve the working tool:** data and the current task come
  before decoration in `RecordIndexPage` and `RecordDetailPage`.
  **Example:** the customer list starts with the useful object name, view and
  filter controls, not a “Welcome back” hero or a stock dashboard row.
- **Review — no extras:** a request fixes the requested element rather than
  replacing an existing pattern in `src/ui`. **Example:** tighter record table
  spacing changes `RecordTable`, not the virtualised table into a new grid.
- **Checked — reference integrity:** every path and component this document
  names must exist; after editing rules run `rg` for each cited path and
  component. **Example:** `rg 'ToneBadge' apps/web/src` verifies both the
  primitive and its uses rather than documenting a wished-for component.
- **Review — screenshots are required:** a pull request that adds or changes a
  rendered screen, component, token or responsive layout includes before and
  after screenshots at desktop width and 375px phone width, in light and
  dark. That is **eight images: before/after × desktop/phone × light/dark**.
  Keep the route, data and viewport matched in each pair. Put all eight in the
  pull request description or link an accessible album. **Example:** changing
  the `RecordCardList` field spacing supplies desktop and 375px captures of
  the affected list in both themes, before and after the change.
- **Review — theme and state coverage:** screenshots include the changed
  loading, empty, error, no-permission, overflow or confirmation state when
  that state is the change. **Example:** changing `DeleteRecordsDialog` shows
  the captured dialog against the same desktop and phone backgrounds in both
  themes; changing only `ToneBadge` shows its affected record status.

Run `pnpm check`, `pnpm lint:deps`, `pnpm test` and the web build before the
pull request. A UI change also needs focused tests for its logic; visual
correctness and the required screenshots remain review work.
