# Export module

A list or a report as an Excel workbook or a CSV — every row its filter
matches, not the page on screen: the legacy `*.export` actions.

- `exportService.ts` walks the same paged reads the screens use
  (`metadata/recordService`, `modules/report`), so an export shows exactly
  what the list would, under the same permission checks.
- `sheetFile.ts` writes the file. What a value *is* in a cell — a number, an
  amount, a date, text — is decided by `metadata/fieldCell.ts`, next to
  `fieldText`; this module only decides how each kind looks.

Exporting is the `record.export` capability on top of reading.
