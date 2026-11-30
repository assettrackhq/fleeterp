import pdfmake from 'pdfmake';
import type { TDocumentDefinitions } from 'pdfmake/interfaces';

/**
 * The one place a PDF is made.
 *
 * The fonts are the PDF standard fourteen, which every viewer carries and the
 * renderer draws from its own metrics — nothing to ship, nothing to load. A
 * document is built from the workspace's own records, so nothing in one may
 * make the renderer fetch a URL or open a file: both policies refuse
 * everything but the fonts' own names, and an image has to arrive as bytes.
 */
const HELVETICA = {
  normal: 'Helvetica',
  bold: 'Helvetica-Bold',
  italics: 'Helvetica-Oblique',
  bolditalics: 'Helvetica-BoldOblique',
};

// The renderer asks the local policy about a standard font by its name too.
const STANDARD_FONTS = new Set<string>(Object.values(HELVETICA));

pdfmake.setFonts({ Helvetica: HELVETICA });
pdfmake.setUrlAccessPolicy(() => false);
pdfmake.setLocalAccessPolicy((path) => STANDARD_FONTS.has(path));

export type PdfDocument = TDocumentDefinitions;

export const renderPdf = (document: PdfDocument): Promise<Buffer> =>
  pdfmake
    .createPdf({
      pageSize: 'A4',
      pageMargins: [36, 36, 36, 48],
      ...document,
      defaultStyle: {
        font: 'Helvetica',
        fontSize: 9,
        lineHeight: 1.2,
        ...document.defaultStyle,
      },
    })
    .getBuffer();
