import type { FieldMetadata } from '@fleeterp/contracts';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { FilesFieldInput } from './FilesFieldInput';
import { SignatureFieldInput } from './SignatureFieldInput';

vi.mock('@/modules/attachments/components/UploadButton', () => ({
  UploadButton: ({
    accept,
    capture,
    label,
  }: {
    accept?: string;
    capture?: string;
    label: string;
  }) => (
    <button data-accept={accept} data-capture={capture} type="button">
      {label}
    </button>
  ),
}));

const field = (name: string, type: 'FILES' | 'SIGNATURE'): FieldMetadata => ({
  id: '00000000-0000-4000-8000-000000000081',
  objectMetadataId: '00000000-0000-4000-8000-000000000082',
  name,
  label: name,
  description: null,
  type,
  icon: null,
  isNullable: true,
  isUnique: false,
  isSystem: false,
  isReadOnly: false,
  isSearchable: false,
  defaultValue: null,
  options: null,
  relation: null,
  position: 0,
});

const input = {
  value: null,
  onChange: () => undefined,
  onCommit: () => undefined,
  onCancel: () => undefined,
  isReadOnly: false,
  autoFocus: false,
};

describe('upload field capabilities', () => {
  it('leaves ordinary document and contract uploads unrestricted', () => {
    expect(
      renderToStaticMarkup(
        <FilesFieldInput {...input} field={field('attachments', 'FILES')} />,
      ),
    ).toContain('<button type="button">Attach file</button>');
  });

  it('offers camera input explicitly for photos and images for signatures', () => {
    const photos = renderToStaticMarkup(
      <FilesFieldInput {...input} field={field('photos', 'FILES')} />,
    );
    expect(photos).toContain('data-accept="image/*"');
    expect(photos).toContain('data-capture="environment"');
    const signature = renderToStaticMarkup(
      <SignatureFieldInput
        {...input}
        field={field('clientSignature', 'SIGNATURE')}
      />,
    );
    expect(signature).toContain('data-accept="image/*"');
    expect(signature).not.toContain('data-capture=');
    expect(signature).toContain('Upload signature');
  });
});
