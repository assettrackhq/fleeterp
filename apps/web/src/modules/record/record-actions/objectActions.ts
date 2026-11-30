import type { RecordRow } from '@fleeterp/contracts';
import type { LucideIcon } from 'lucide-react';
import type { ComponentType } from 'react';
import { PRINT_ACTIONS } from './printActions';
import { SALES_ACTIONS } from './salesActions';
import { SIM_CARD_ACTIONS } from './simCardActions';

/**
 * Actions that belong to an object rather than to a field.
 *
 * The engine renders every object from metadata, which covers reading and
 * editing. What it cannot express is a verb — posting a SIM batch writes rows
 * in a second table, converting a quotation raises a whole invoice — so each of
 * those is a procedure with a name, and this is where the detail header learns
 * that the verb exists.
 *
 * `run` returns the sentence to show afterwards rather than a result object:
 * every action reports something different, and the alternative is a result
 * type that is the union of everything any action has ever returned.
 *
 * Keyed by `namePlural`, exactly like `RecordRules` on the server: the two
 * halves of one module are named the same thing on both sides.
 */
/** What an action that asks first is handed: the record, and a way out. */
export type ActionDialogProps = {
  objectName: string;
  recordId: string;
  onOpenChange: (open: boolean) => void;
};

export type ObjectAction = {
  key: string;
  label: string;
  icon: LucideIcon;
  permission: string;
  variant?: 'default' | 'outline';
  /** Whether the action applies to the record as it stands. */
  isAvailable: (record: RecordRow) => boolean;
  /**
   * Done once, and the proof is a record elsewhere pointing back at this one —
   * the invoice raised off a job form. The action hides while one exists.
   */
  unlessLinkedFrom?: { objectName: string; fieldName: string };
} & (
  | {
      /** Runs it, and answers with what to tell the user. */
      run: (recordId: string) => Promise<string>;
    }
  | {
      /** Opens a page the API serves — a printed document — in a new tab. */
      href: (recordId: string) => string;
    }
  | {
      /** Asks for something first; the dialog runs the action itself. */
      Dialog: ComponentType<ActionDialogProps>;
    }
);

type ActionRegistry = Record<string, ObjectAction[]>;

// Several modules can add verbs to one object — an invoice is posted by the
// sales actions and printed by the print ones — so the registries are joined
// per object rather than spread over each other.
const joined = (...registries: ActionRegistry[]): ActionRegistry =>
  registries.reduce<ActionRegistry>((all, registry) => {
    for (const [objectName, actions] of Object.entries(registry)) {
      all[objectName] = [...(all[objectName] ?? []), ...actions];
    }

    return all;
  }, {});

export const OBJECT_ACTIONS: ActionRegistry = joined(
  SIM_CARD_ACTIONS,
  SALES_ACTIONS,
  PRINT_ACTIONS,
);

export const objectActionsFor = (objectName: string): ObjectAction[] =>
  OBJECT_ACTIONS[objectName] ?? [];
