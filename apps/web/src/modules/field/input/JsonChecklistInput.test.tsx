import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { JsonChecklistInput } from './JsonChecklistInput';

const props = {
  field: { id: 'details', type: 'JSON' },
  isReadOnly: false,
  autoFocus: false,
  onCancel: () => undefined,
  onChange: () => undefined,
  onCommit: () => undefined,
};

describe('JsonChecklistInput', () => {
  it('renders checklist booleans as labelled touch-sized controls', () => {
    const html = renderToStaticMarkup(
      <JsonChecklistInput
        {...props}
        value={{ checklist: { tyresAndWheels: false, lights: true } }}
      />,
    );
    expect(html).toContain('role="checkbox"');
    expect(html).toContain('tyres And Wheels');
    expect(html).toContain('min-h-11');
    expect((html.match(/role="checkbox"/g) ?? []).length).toBe(2);
  });

  it('renders the job form flat checklists field', () => {
    const html = renderToStaticMarkup(
      <JsonChecklistInput {...props} value={{ tyres: false, lights: true }} />,
    );
    expect((html.match(/role="checkbox"/g) ?? []).length).toBe(2);
  });
});
