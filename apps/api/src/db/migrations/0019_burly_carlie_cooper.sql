CREATE TABLE "contract" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"name" text NOT NULL,
	"customer_id" uuid NOT NULL,
	"division_id" uuid,
	"start_date" timestamp (3) with time zone,
	"end_date" timestamp (3) with time zone,
	"contract_reference" text,
	"description" text,
	"attachments" jsonb,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp (3) with time zone,
	"deleted_by" uuid,
	CONSTRAINT "contract_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
CREATE TABLE "contract_line" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"product_id" uuid NOT NULL,
	"description" text,
	"asset_type" text,
	"price_level" text DEFAULT 'retail' NOT NULL,
	"unit_price" jsonb,
	"uom" text DEFAULT 'pcs' NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp (3) with time zone,
	"deleted_by" uuid,
	"document_id" uuid NOT NULL,
	CONSTRAINT "contract_line_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
CREATE TABLE "invoice" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"status" text DEFAULT 'unposted' NOT NULL,
	"invoice_date" timestamp (3) with time zone,
	"due_date" timestamp (3) with time zone,
	"customer_id" uuid NOT NULL,
	"division_id" uuid,
	"name" text,
	"po_number" text,
	"job_form_id" uuid,
	"description" text,
	"subtotal" jsonb,
	"tax_total" jsonb,
	"total" jsonb,
	"posted_at" timestamp (3) with time zone,
	"paid_at" timestamp (3) with time zone,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp (3) with time zone,
	"deleted_by" uuid,
	CONSTRAINT "invoice_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
CREATE TABLE "invoice_line" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"product_id" uuid NOT NULL,
	"description" text,
	"asset_type" text,
	"price_level" text DEFAULT 'retail' NOT NULL,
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
	CONSTRAINT "invoice_line_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
CREATE TABLE "product" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"name" text NOT NULL,
	"alias" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"type" text DEFAULT 'normal' NOT NULL,
	"department" text,
	"category" text,
	"description" text,
	"barcode" text,
	"cost" jsonb,
	"uom" text DEFAULT 'pcs' NOT NULL,
	"taxable" boolean DEFAULT true NOT NULL,
	"price" jsonb,
	"prices" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"notes" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp (3) with time zone,
	"deleted_by" uuid,
	CONSTRAINT "product_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
CREATE TABLE "quotation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"quote_date" timestamp (3) with time zone,
	"customer_id" uuid NOT NULL,
	"division_id" uuid,
	"sales_person" text,
	"description" text,
	"subtotal" jsonb,
	"tax_total" jsonb,
	"total" jsonb,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp (3) with time zone,
	"deleted_by" uuid,
	CONSTRAINT "quotation_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
CREATE TABLE "quotation_line" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"product_id" uuid NOT NULL,
	"description" text,
	"asset_type" text,
	"price_level" text DEFAULT 'retail' NOT NULL,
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
	CONSTRAINT "quotation_line_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
CREATE TABLE "subscription" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"party" text DEFAULT 'customer' NOT NULL,
	"name" text NOT NULL,
	"customer_id" uuid NOT NULL,
	"division_id" uuid,
	"job_form_id" uuid,
	"interval" text DEFAULT 'monthly' NOT NULL,
	"last_run_at" timestamp (3) with time zone,
	"next_run_at" timestamp (3) with time zone NOT NULL,
	"description" text,
	"subtotal" jsonb,
	"tax_total" jsonb,
	"total" jsonb,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp (3) with time zone,
	"deleted_by" uuid,
	CONSTRAINT "subscription_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
CREATE TABLE "subscription_line" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"product_id" uuid NOT NULL,
	"description" text,
	"asset_type" text,
	"price_level" text DEFAULT 'retail' NOT NULL,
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
	CONSTRAINT "subscription_line_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
ALTER TABLE "contract" ADD CONSTRAINT "contract_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract" ADD CONSTRAINT "contract_division_id_customer_division_id_fk" FOREIGN KEY ("division_id") REFERENCES "public"."customer_division"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_line" ADD CONSTRAINT "contract_line_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_line" ADD CONSTRAINT "contract_line_document_id_contract_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."contract"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_division_id_customer_division_id_fk" FOREIGN KEY ("division_id") REFERENCES "public"."customer_division"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_job_form_id_job_form_id_fk" FOREIGN KEY ("job_form_id") REFERENCES "public"."job_form"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_line" ADD CONSTRAINT "invoice_line_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_line" ADD CONSTRAINT "invoice_line_document_id_invoice_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."invoice"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation" ADD CONSTRAINT "quotation_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation" ADD CONSTRAINT "quotation_division_id_customer_division_id_fk" FOREIGN KEY ("division_id") REFERENCES "public"."customer_division"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation_line" ADD CONSTRAINT "quotation_line_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation_line" ADD CONSTRAINT "quotation_line_document_id_quotation_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."quotation"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_division_id_customer_division_id_fk" FOREIGN KEY ("division_id") REFERENCES "public"."customer_division"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_job_form_id_job_form_id_fk" FOREIGN KEY ("job_form_id") REFERENCES "public"."job_form"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_line" ADD CONSTRAINT "subscription_line_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_line" ADD CONSTRAINT "subscription_line_document_id_subscription_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."subscription"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contract_workspace_id_created_at_id_index" ON "contract" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "contract_workspace_id_status_end_date_index" ON "contract" USING btree ("workspace_id","status","end_date") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "contract_workspace_id_customer_id_index" ON "contract" USING btree ("workspace_id","customer_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "contract_name_trgm" ON "contract" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "contract_record_number_trgm" ON "contract" USING gin ("record_number" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "contract_line_workspace_id_created_at_id_index" ON "contract_line" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "contract_line_workspace_id_document_id_index" ON "contract_line" USING btree ("workspace_id","document_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "invoice_workspace_id_created_at_id_index" ON "invoice" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "invoice_workspace_id_status_invoice_date_index" ON "invoice" USING btree ("workspace_id","status","invoice_date") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "invoice_workspace_id_customer_id_index" ON "invoice" USING btree ("workspace_id","customer_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "invoice_workspace_id_due_date_index" ON "invoice" USING btree ("workspace_id","due_date") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "invoice_workspace_id_job_form_id_index" ON "invoice" USING btree ("workspace_id","job_form_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "invoice_record_number_trgm" ON "invoice" USING gin ("record_number" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "invoice_po_number_trgm" ON "invoice" USING gin ("po_number" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "invoice_line_workspace_id_created_at_id_index" ON "invoice_line" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "invoice_line_workspace_id_document_id_index" ON "invoice_line" USING btree ("workspace_id","document_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "product_workspace_id_created_at_id_index" ON "product" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "product_workspace_id_status_name_index" ON "product" USING btree ("workspace_id","status","name") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "product_name_trgm" ON "product" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "product_alias_trgm" ON "product" USING gin ("alias" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "product_record_number_trgm" ON "product" USING gin ("record_number" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "quotation_workspace_id_created_at_id_index" ON "quotation" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "quotation_workspace_id_status_quote_date_index" ON "quotation" USING btree ("workspace_id","status","quote_date") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "quotation_workspace_id_customer_id_index" ON "quotation" USING btree ("workspace_id","customer_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "quotation_record_number_trgm" ON "quotation" USING gin ("record_number" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "quotation_line_workspace_id_created_at_id_index" ON "quotation_line" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "quotation_line_workspace_id_document_id_index" ON "quotation_line" USING btree ("workspace_id","document_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "subscription_workspace_id_created_at_id_index" ON "subscription" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "subscription_workspace_id_party_status_index" ON "subscription" USING btree ("workspace_id","party","status") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "subscription_workspace_id_status_next_run_at_index" ON "subscription" USING btree ("workspace_id","status","next_run_at") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "subscription_workspace_id_customer_id_index" ON "subscription" USING btree ("workspace_id","customer_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "subscription_record_number_trgm" ON "subscription" USING gin ("record_number" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "subscription_name_trgm" ON "subscription" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "subscription_line_workspace_id_created_at_id_index" ON "subscription_line" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "subscription_line_workspace_id_document_id_index" ON "subscription_line" USING btree ("workspace_id","document_id") WHERE deleted_at is null;