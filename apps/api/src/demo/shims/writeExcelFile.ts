import writeXlsxFile from 'write-excel-file/browser';

// Stands in for `write-excel-file/node` in the demo build: the same workbook
// from the library's browser build, handed back as the bytes the node build's
// `toBuffer` gives.
const writeWorkbook = (...args: Parameters<typeof writeXlsxFile>) => ({
  toBuffer: async () =>
    new Uint8Array(await (await writeXlsxFile(...args).toBlob()).arrayBuffer()),
});

// biome-ignore lint/style/noDefaultExport: it replaces a module whose export is the default.
export default writeWorkbook;
