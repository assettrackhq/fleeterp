import pdfmake from 'pdfmake';
// @ts-expect-error — the font container ships as untyped CommonJS.
import helvetica from 'pdfmake/build/standard-fonts/Helvetica';
import type { TDocumentDefinitions } from 'pdfmake/interfaces';

// Stands in for modules/print/pdf.ts in the demo build. The browser build of
// pdfmake cannot read the standard fonts' metrics from disk, so it is handed
// them as a font container; the layout and the rest are print/pdf.ts's own.
const browserPdfmake = pdfmake as typeof pdfmake & {
  addFontContainer: (container: unknown) => void;
};

browserPdfmake.addFontContainer(helvetica);
pdfmake.setUrlAccessPolicy(() => false);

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
