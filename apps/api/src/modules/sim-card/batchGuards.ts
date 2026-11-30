/**
 * The batch actions — what the legacy system exposes as
 * `POST /v1/action/{module}/posting/{id}`.
 *
 * They are procedures rather than status writes because each one *does*
 * something: posting a receive is what brings three hundred SIMs into stock,
 * and posting an activation is what turns them on. The status that follows is
 * the record of the action, which is why the catalogue marks it read-only —
 * there is no path that moves a batch without doing the work.
 *
 * Every one of them is a single transaction. The legacy transaction boundary
 * was never observable; all-or-nothing is the only boundary that leaves the
 * batch and its SIMs able to agree, so that is what this does, as a decision
 * rather than an observation.
 *
 * The guards themselves are in `metadata/recordGuards.ts` — every named action
 * in the product asks the same three questions before it acts.
 */
export type PostResult = { status: string; simCards: number };
