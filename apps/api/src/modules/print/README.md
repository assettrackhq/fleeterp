# Print module

Printed documents: the PDF route, the letterhead blocks every page shares, the generic record sheet, and the registry of layouts the owning modules declare (`modules/sales/print/`, `modules/job-form/print.ts`). Sending a document with its PDF attached goes through the `mail` queue.

Twenty has no printed documents to model this on; the registry follows the repo's own `metadata/recordRules.ts`, where each module declares its part and one file collects them.
