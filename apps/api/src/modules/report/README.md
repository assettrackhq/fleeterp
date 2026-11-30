# Report module

The report engine: `registry.ts` lists every report and runs one, and
`reportColumns.ts` turns a report's columns into the field metadata the client
renders them by. A report pages by keyset like a list does
(`metadata/cursor.ts`).

The fleet reports live here (asset audit, SIM cards on assets). A report over
another module's data lives in that module and is added to the registry — the
finance reports are in `modules/sales/reports/`.
