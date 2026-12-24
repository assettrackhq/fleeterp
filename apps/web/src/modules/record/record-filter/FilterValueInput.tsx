import {
  FILTER_OPERATORS_BY_FIELD_TYPE,
  type FieldMetadata,
  type FilterOperator,
  LIST_VALUE_OPERATORS,
  VALUELESS_OPERATORS,
  type ViewFilter,
} from '@fleeterp/contracts';
import { getFieldTypeDefinition } from '@/modules/field/registry';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ui/input/select';
import { OPERATOR_LABEL } from './constants/operatorLabels';

export type FilterValueInputProps = {
  field: FieldMetadata;
  filter: ViewFilter;
  onChange: (filter: ViewFilter) => void;
};

const asPair = (value: unknown): [unknown, unknown] =>
  Array.isArray(value) ? [value[0] ?? null, value[1] ?? null] : [null, null];

/**
 * The filter editor reuses the field type's own Input component, so a date
 * filter gets the date picker and a select filter gets the option list — with
 * no per-type branching here.
 *
 * What it does branch on is the *operator*, because the operator decides the
 * shape of the value: `is` takes a scalar, `isAnyOf` a list, `between` exactly
 * two bounds. Changing the operator therefore rewrites the stored value into
 * the shape that operator needs.
 */
export const FilterValueInput = ({
  field,
  filter,
  onChange,
}: FilterValueInputProps) => {
  const { Input } = getFieldTypeDefinition(field.type);
  const operators: readonly FilterOperator[] =
    FILTER_OPERATORS_BY_FIELD_TYPE[field.type];

  const isBetween = filter.operator === 'between';
  // note: one value per list operator for now; picking several is a registry
  // capability to add to FieldTypeDefinition, not a field.type branch here.
  const isListValued =
    !isBetween &&
    LIST_VALUE_OPERATORS.some((operator) => operator === filter.operator);

  const [from, to] = asPair(filter.value);
  const inputValue = isBetween
    ? from
    : isListValued && Array.isArray(filter.value)
      ? (filter.value[0] ?? null)
      : filter.value;

  const inputProps = {
    // A relative-date comparison stores a day count, never an ISO date. Only
    // its input needs a different field; the chip still names the date field.
    field:
      filter.operator === 'inNextDays'
        ? {
            ...field,
            type: 'NUMBER' as const,
            label: 'days',
            isNullable: false,
          }
        : field,
    isReadOnly: false,
    onCancel: () => undefined,
    onCommit: () => undefined,
  };

  return (
    <div className="space-y-2">
      <Select
        onValueChange={(next) => {
          const operator = next as FilterOperator;

          onChange({
            ...filter,
            operator,
            value:
              operator === 'between'
                ? [inputValue, null]
                : LIST_VALUE_OPERATORS.some(
                      (candidate) => candidate === operator,
                    )
                  ? [inputValue]
                  : inputValue,
          });
        }}
        value={filter.operator}
      >
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {operators.map((operator) => (
            <SelectItem key={operator} value={operator}>
              {OPERATOR_LABEL[operator]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {isBetween && (
        <div className="grid grid-cols-2 gap-2">
          <Input
            {...inputProps}
            autoFocus
            onChange={(value) => onChange({ ...filter, value: [value, to] })}
            value={from}
          />
          <Input
            {...inputProps}
            autoFocus={false}
            onChange={(value) => onChange({ ...filter, value: [from, value] })}
            value={to}
          />
        </div>
      )}

      {!isBetween &&
        !VALUELESS_OPERATORS.some(
          (operator) => operator === filter.operator,
        ) && (
          <Input
            {...inputProps}
            autoFocus
            onChange={(value) =>
              onChange({ ...filter, value: isListValued ? [value] : value })
            }
            value={inputValue}
          />
        )}
    </div>
  );
};
