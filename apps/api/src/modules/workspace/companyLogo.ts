import { readAttachment } from '#/modules/attachment/attachmentService';

const FILE_PATH = /^\/files\/([0-9a-f-]{36})$/i;
const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

/**
 * Reads a workspace-owned image for the PDF letterhead. Anything that is not
 * an uploaded file reference returns no logo; in particular, no URL is fetched.
 */
export const loadCompanyLogo = async (
  workspaceId: string,
  logoPath: string | null,
): Promise<string | null> => {
  const fileId = logoPath?.match(FILE_PATH)?.[1];

  if (fileId === undefined) return null;

  const file = await readAttachment(workspaceId, fileId);

  if (file === null) return null;

  const isPng =
    file.mimeType === 'image/png' &&
    file.bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE);
  const isJpeg =
    file.mimeType === 'image/jpeg' &&
    file.bytes[0] === 0xff &&
    file.bytes[1] === 0xd8;

  if (!isPng && !isJpeg) return null;

  return `data:${file.mimeType};base64,${file.bytes.toString('base64')}`;
};
