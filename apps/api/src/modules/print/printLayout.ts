/** A rendered PDF and the name it is served and attached under. */
export type RenderedDocument = {
  filename: string;
  bytes: Buffer;
};

/** What an e-mail of the document says, and who it goes to by default. */
export type Envelope = {
  recordNumber: string;
  recipient: string | null;
  subject: string;
  body: string;
};

/**
 * How one object prints. Each module declares its own — the sales documents
 * in `modules/sales/print.ts`, the job form in `modules/job-form/print.ts` —
 * and `printLayouts.ts` collects them, the same way `RecordRules` are
 * collected: the print module renders, the owning module knows what its
 * document says.
 */
export type PrintLayout = {
  render: (workspaceId: string, recordId: string) => Promise<RenderedDocument>;
  envelope: (workspaceId: string, recordId: string) => Promise<Envelope>;
};
