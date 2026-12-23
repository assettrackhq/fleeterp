import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Button } from './button';
import { Checkbox } from './checkbox';
import { Input } from './input';
import { Label } from './label';
import { Select, SelectTrigger, SelectValue } from './select';
import { Switch } from './switch';
import { Textarea } from './textarea';

const render = (element: ReactNode) => renderToStaticMarkup(element);

describe('Button', () => {
  it('keeps native form submission and Routly icon composition', () => {
    const html = render(
      <Button icon={<span data-testid="icon" />} size="sm">
        Save
      </Button>,
    );

    expect(html).toContain('<button');
    expect(html).not.toContain('type=');
    expect(html).toContain('h-8');
    expect(html.indexOf('data-testid')).toBeLessThan(html.indexOf('Save'));
  });

  it('preserves asChild, variants and disabled semantics', () => {
    const link = render(
      <Button asChild variant="ghost">
        <a href="/customers">Customers</a>
      </Button>,
    );
    const disabled = render(
      <Button disabled variant="destructive">
        Delete
      </Button>,
    );

    expect(link).toContain('<a');
    expect(link).not.toContain('<button');
    expect(link).toContain('hover:bg-muted');
    expect(disabled).toContain('disabled=""');
    expect(disabled).toContain('bg-destructive');
    expect(disabled).toContain('disabled:text-muted-foreground');
  });

  it('keeps variant foregrounds with custom text sizes', () => {
    const html = render(<Button>New customer</Button>);

    expect(html).toContain('text-primary-foreground');
    expect(html).toContain('text-body');
  });
});

describe('Text fields', () => {
  it('ports the shared fill, focus ring, autofocus marker and disabled state', () => {
    const html = render(
      <Input aria-label="Name" autoFocus disabled placeholder="Name" />,
    );

    expect(html).toContain('aria-label="Name"');
    expect(html).toContain('data-autofocus=""');
    expect(html).toContain('disabled=""');
    expect(html).toContain('focus-visible:ring-ring');
    expect(html).toContain('bg-foreground/[0.05]');
  });

  it('keeps textarea sizing and mobile input type', () => {
    const html = render(<Textarea aria-label="Notes" />);

    expect(html).toContain('min-h-20');
    expect(html).toContain('text-base');
    expect(html).toContain('md:text-field');
  });
});

describe('Label', () => {
  it('is a label when it names a control and a caption otherwise', () => {
    const label = render(<Label htmlFor="email">Email</Label>);
    const caption = render(<Label>Status</Label>);

    expect(label).toContain('<label');
    expect(label).toContain('for="email"');
    expect(caption).toContain('<span');
    expect(caption).not.toContain('<label');
  });
});

describe('Selection controls', () => {
  it('keeps checkbox mixed and disabled states accessible', () => {
    const html = render(
      <Checkbox aria-label="Select all" checked="indeterminate" disabled />,
    );

    expect(html).toContain('role="checkbox"');
    expect(html).toContain('aria-checked="mixed"');
    expect(html).toContain('disabled=""');
    expect(html).toContain('focus-visible:outline-ring');
  });

  it('ports the native keyboard switch without losing onCheckedChange', () => {
    const html = render(
      <Switch
        aria-label="Enabled"
        checked
        disabled
        onCheckedChange={() => {}}
      />,
    );

    expect(html).toContain('type="checkbox"');
    expect(html).toContain('role="switch"');
    expect(html).toContain('aria-checked="true"');
    expect(html).toContain('checked=""');
    expect(html).toContain('disabled=""');
    expect(html).toContain('peer-focus-visible:outline-ring');
    expect(html).toContain('translate-x-3.5');
  });

  it('keeps the select combobox API and keyboard focus styling', () => {
    const html = render(
      <Select disabled>
        <SelectTrigger aria-label="Status">
          <SelectValue placeholder="Pick a status" />
        </SelectTrigger>
      </Select>,
    );

    expect(html).toContain('role="combobox"');
    expect(html).toContain('aria-label="Status"');
    expect(html).toContain('disabled=""');
    expect(html).toContain('focus-visible:ring-ring');
  });
});
