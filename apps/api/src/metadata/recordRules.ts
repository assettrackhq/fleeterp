import { assetRules } from '#/modules/asset/assetRules';
import { jobFormDeviceRules } from '#/modules/job-form/deviceRules';
import { jobFormRules } from '#/modules/job-form/rules';
import { salesRules } from '#/modules/sales/rules';
import {
  simCardActivationRules,
  simCardDeactivationRules,
  simCardReceiveRules,
} from '#/modules/sim-card/rules';
import type { ObjectDefinition } from './metadataService';
import type { Tx } from './recordNumbering';
import type { AnyRow } from './row';

/**
 * Who is writing, and what they are allowed to do. Passed to every rule so a
 * business rule can be stated as "this transition needs this permission"
 * instead of being split between a router and a service.
 */
export type ActorContext = {
  workspaceId: string;
  userId: string;
  permissions: ReadonlySet<string>;
};

export type WriteContext = ActorContext;

export type RecordRuleArgs = {
  tx: Tx;
  object: ObjectDefinition;
  // The row as stored, before this write.
  current: AnyRow;
  // The parsed, metadata-validated values the client is writing.
  values: AnyRow;
  context: WriteContext;
};

export type RecordRules = {
  /**
   * Runs after generic validation and before the INSERT. Same contract as
   * `beforeUpdate` without a `current` row — a derived column that has to be
   * right on the first save (a batch total, an end number) is computed in both.
   */
  beforeCreate?: (
    args: Omit<RecordRuleArgs, 'current'>,
  ) => AnyRow | Promise<AnyRow>;
  /**
   * Runs after generic validation and before the UPDATE. Throws to reject the
   * write, or returns extra column values to write alongside it — a status
   * change stamping its own timestamp, for instance.
   */
  beforeUpdate?: (args: RecordRuleArgs) => AnyRow | Promise<AnyRow>;
  /**
   * Runs with the live row before it is soft-deleted. A bulk delete calls this
   * once per row, inside the transaction, so one refusal rejects the whole write.
   */
  beforeDelete?: (args: Omit<RecordRuleArgs, 'values'>) => void | Promise<void>;
  /**
   * Runs inside the same transaction as the write, after it, with the rows it
   * touched. For what the row cannot compute about itself: a document's totals
   * are a fact about its lines, so writing a line is what has to recompute
   * them.
   */
  afterWrite?: (args: {
    tx: Tx;
    object: ObjectDefinition;
    rows: AnyRow[];
    context: WriteContext;
  }) => Promise<void>;
};

/**
 * Business rules that the metadata cannot express.
 *
 * Almost nothing belongs here: `isNullable`, `isReadOnly` and the field type's
 * own schema already cover most of what a form needs, and every rule added
 * here is behaviour that no longer falls out of the catalogue. It exists for
 * the cases where the rule *is* the product — a job form's lifecycle is the
 * module, not a property of any one field.
 *
 * Keyed by `namePlural`, which is also the object's API name and its URL.
 */
const RULES: Record<string, RecordRules> = {
  assets: assetRules,
  'job-forms': jobFormRules,
  'job-form-devices': jobFormDeviceRules,
  'sim-card-receives': simCardReceiveRules,
  'sim-card-activations': simCardActivationRules,
  'sim-card-deactivations': simCardDeactivationRules,
  ...salesRules,
};

export const getRecordRules = (objectName: string): RecordRules | undefined =>
  RULES[objectName];
