CREATE TABLE "credit_note" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"credit_date" timestamp (3) with time zone,
	"customer_id" uuid NOT NULL,
	"division_id" uuid,
	"invoice_id" uuid NOT NULL,
	"reason" text,
	"subtotal" jsonb,
	"tax_total" jsonb,
	"total" jsonb,
	"posted_at" timestamp (3) with time zone,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp (3) with time zone,
	"deleted_by" uuid,
	CONSTRAINT "credit_note_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
CREATE TABLE "credit_note_line" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"product_id" uuid NOT NULL,
	"description" text,
	"asset_type_id" uuid,
	"price_level_id" uuid,
	"unit_price" jsonb,
	"uom" text DEFAULT 'pcs' NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp (3) with time zone,
	"deleted_by" uuid,
	"quantity" integer DEFAULT 1 NOT NULL,
	"amount" jsonb,
	"document_id" uuid NOT NULL,
	CONSTRAINT "credit_note_line_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
CREATE TABLE "payment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"invoice_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"payment_date" timestamp (3) with time zone NOT NULL,
	"amount" jsonb NOT NULL,
	"method" text DEFAULT 'bank_transfer' NOT NULL,
	"reference" text,
	"notes" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp (3) with time zone,
	"deleted_by" uuid,
	CONSTRAINT "payment_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "amount_paid" jsonb;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "amount_credited" jsonb;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "balance_due" jsonb;--> statement-breakpoint
ALTER TABLE "credit_note" ADD CONSTRAINT "credit_note_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_note" ADD CONSTRAINT "credit_note_division_id_customer_division_id_fk" FOREIGN KEY ("division_id") REFERENCES "public"."customer_division"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_note" ADD CONSTRAINT "credit_note_invoice_id_invoice_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoice"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_note_line" ADD CONSTRAINT "credit_note_line_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_note_line" ADD CONSTRAINT "credit_note_line_asset_type_id_asset_type_id_fk" FOREIGN KEY ("asset_type_id") REFERENCES "public"."asset_type"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_note_line" ADD CONSTRAINT "credit_note_line_price_level_id_price_level_id_fk" FOREIGN KEY ("price_level_id") REFERENCES "public"."price_level"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_note_line" ADD CONSTRAINT "credit_note_line_document_id_credit_note_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."credit_note"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment" ADD CONSTRAINT "payment_invoice_id_invoice_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoice"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment" ADD CONSTRAINT "payment_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "credit_note_workspace_id_created_at_id_index" ON "credit_note" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "credit_note_workspace_id_status_credit_date_index" ON "credit_note" USING btree ("workspace_id","status","credit_date") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "credit_note_workspace_id_customer_id_index" ON "credit_note" USING btree ("workspace_id","customer_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "credit_note_workspace_id_invoice_id_index" ON "credit_note" USING btree ("workspace_id","invoice_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "credit_note_line_workspace_id_created_at_id_index" ON "credit_note_line" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "credit_note_line_workspace_id_document_id_index" ON "credit_note_line" USING btree ("workspace_id","document_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "payment_workspace_id_created_at_id_index" ON "payment" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "payment_workspace_id_invoice_id_index" ON "payment" USING btree ("workspace_id","invoice_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "payment_workspace_id_customer_id_index" ON "payment" USING btree ("workspace_id","customer_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "payment_workspace_id_payment_date_index" ON "payment" USING btree ("workspace_id","payment_date") WHERE deleted_at is null;--> statement-breakpoint
-- An invoice marked paid before payments were rows gets the payment that paid
-- it, so its status stays what its payments add up to (modules/sales/invoiceBalance.ts).
INSERT INTO "payment" ("workspace_id", "record_number", "invoice_id", "customer_id", "payment_date", "amount", "method", "reference")
SELECT
  i."workspace_id",
  'TP-PAY' || lpad((row_number() OVER (PARTITION BY i."workspace_id" ORDER BY coalesce(i."paid_at", i."updated_at"), i."id"))::text, 6, '0'),
  i."id",
  i."customer_id",
  coalesce(i."paid_at", i."updated_at"),
  i."total",
  'other',
  'Marked paid before payments were recorded'
FROM "invoice" i
WHERE i."status" = 'paid' AND i."total" IS NOT NULL AND i."deleted_at" IS NULL;
--> statement-breakpoint
UPDATE "invoice" SET "posted_at" = coalesce("posted_at", "updated_at")
WHERE "status" IN ('posted', 'paid');
--> statement-breakpoint
UPDATE "invoice" SET
  "amount_paid" = CASE WHEN "status" = 'paid' THEN "total"
    ELSE jsonb_build_object('amountMicros', 0, 'currencyCode', "total" ->> 'currencyCode') END,
  "amount_credited" = jsonb_build_object('amountMicros', 0, 'currencyCode', "total" ->> 'currencyCode'),
  "balance_due" = CASE WHEN "status" = 'paid'
    THEN jsonb_build_object('amountMicros', 0, 'currencyCode', "total" ->> 'currencyCode')
    ELSE "total" END
WHERE "status" IN ('posted', 'paid') AND "total" IS NOT NULL;
