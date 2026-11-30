import type { RecordRow } from '@fleeterp/contracts';
import {
  BanIcon,
  BanknoteIcon,
  FileMinusIcon,
  FileOutputIcon,
  PlayIcon,
  ReceiptIcon,
  StampIcon,
} from 'lucide-react';
import { client } from '@/lib/orpc';
import { formatDate } from '@/modules/field/utils/format';
import type { ObjectAction } from './objectActions';

const isOpenInvoice = (record: RecordRow): boolean =>
  record.status === 'unposted' || record.status === 'pending';

/**
 * The sales documents: convert a quotation, post, pay, credit or cancel an
 * invoice, post a credit note, bill a subscription, invoice a completed job
 * form. Every rule behind them is a decision rather than an observation — the
 * buttons only offer what the server will accept.
 */
export const SALES_ACTIONS: Record<string, ObjectAction[]> = {
  quotations: [
    {
      key: 'convert',
      label: 'Convert to invoice',
      icon: FileOutputIcon,
      permission: 'sales.convert',
      // Only an approved quote converts: an open one has not been agreed.
      isAvailable: (record) => record.status === 'approved',
      run: async (recordId) => {
        const result = await client.sales.convertQuotation({
          quotationId: recordId,
        });

        return `Invoiced as ${result.recordNumber}`;
      },
    },
  ],
  invoices: [
    {
      key: 'post',
      label: 'Post invoice',
      icon: StampIcon,
      permission: 'sales.post',
      isAvailable: isOpenInvoice,
      run: async (recordId) => {
        const result = await client.sales.postInvoice({ invoiceId: recordId });

        return `${result.recordNumber} posted`;
      },
    },
    {
      key: 'pay',
      label: 'Mark paid',
      icon: BanknoteIcon,
      permission: 'sales.pay',
      isAvailable: (record) => record.status === 'posted',
      run: async (recordId) => {
        const result = await client.sales.payInvoice({ invoiceId: recordId });

        return `${result.recordNumber} marked paid`;
      },
    },
    {
      key: 'credit',
      label: 'Credit note',
      icon: FileMinusIcon,
      permission: 'sales.post',
      variant: 'outline',
      // Raised as a draft with every line, to be trimmed before it is posted.
      isAvailable: (record) => record.status === 'posted',
      run: async (recordId) => {
        const result = await client.sales.raiseCreditNote({
          invoiceId: recordId,
        });

        return `Credit note ${result.recordNumber} raised as a draft`;
      },
    },
    {
      key: 'cancel',
      label: 'Cancel invoice',
      icon: BanIcon,
      permission: 'sales.post',
      variant: 'outline',
      isAvailable: isOpenInvoice,
      run: async (recordId) => {
        const result = await client.sales.cancelInvoice({
          invoiceId: recordId,
        });

        return `${result.recordNumber} cancelled`;
      },
    },
  ],
  'credit-notes': [
    {
      key: 'post',
      label: 'Post credit note',
      icon: StampIcon,
      permission: 'sales.post',
      isAvailable: (record) => record.status === 'draft',
      run: async (recordId) => {
        const result = await client.sales.postCreditNote({
          creditNoteId: recordId,
        });

        return `${result.recordNumber} posted`;
      },
    },
  ],
  'job-forms': [
    {
      key: 'invoice',
      label: 'Raise invoice',
      icon: ReceiptIcon,
      permission: 'sales.convert',
      // Billed once the work is accepted, as the task type's service product,
      // and only once: the invoice carries the form's id.
      isAvailable: (record) => record.status === 'completed',
      unlessLinkedFrom: { objectName: 'invoices', fieldName: 'jobFormId' },
      run: async (recordId) => {
        const result = await client.sales.invoiceJobForm({
          jobFormId: recordId,
        });

        return `Invoiced as ${result.recordNumber}`;
      },
    },
  ],
  subscriptions: [
    {
      key: 'run',
      label: 'Bill now',
      icon: PlayIcon,
      permission: 'sales.run',
      isAvailable: (record) => record.status === 'active',
      run: async (recordId) => {
        const result = await client.sales.runSubscription({
          subscriptionId: recordId,
        });

        return `Billed as ${result.recordNumber}; next run ${formatDate(result.nextRunAt.toISOString())}`;
      },
    },
  ],
};
