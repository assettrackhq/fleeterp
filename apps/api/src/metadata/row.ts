/**
 * A row of a table the code has no generated type for.
 *
 * The engine is metadata-driven: which table a request touches, and which
 * columns that table has, are known at runtime rather than at compile time, so
 * every row passing through it is a bag of unknown values. Type safety returns
 * at the edges — `recordValues` validates what comes in against the field's own
 * schema, `wireRow` converts what goes out — and this type names the space in
 * between.
 *
 * Declared once because eight files pass one of these around, and eight local
 * aliases read as eight different things.
 */
export type AnyRow = Record<string, unknown>;
