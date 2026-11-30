ALTER TABLE "invoice" ADD COLUMN "quotation_id" uuid;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "subscription_id" uuid;--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_quotation_id_quotation_id_fk" FOREIGN KEY ("quotation_id") REFERENCES "public"."quotation"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_subscription_id_subscription_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "public"."subscription"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contract_line_workspace_id_product_id_index" ON "contract_line" USING btree ("workspace_id","product_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "invoice_workspace_id_quotation_id_index" ON "invoice" USING btree ("workspace_id","quotation_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "invoice_workspace_id_subscription_id_index" ON "invoice" USING btree ("workspace_id","subscription_id") WHERE deleted_at is null;