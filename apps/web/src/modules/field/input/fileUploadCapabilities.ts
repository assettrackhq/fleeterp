/** Photo evidence is a declared field capability; document files keep the picker. */
export const fileUploadCapabilities = (
  fieldName: string,
): { accept?: string; capture?: 'environment' } =>
  fieldName === 'photos' ? { accept: 'image/*', capture: 'environment' } : {};
