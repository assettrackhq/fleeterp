DROP INDEX "invoice_workspace_id_job_form_id_index";--> statement-breakpoint
DROP INDEX "invoice_workspace_id_quotation_id_index";--> statement-breakpoint
CREATE UNIQUE INDEX "invoice_workspace_id_subscription_id_invoice_date_index" ON "invoice" USING btree ("workspace_id","subscription_id","invoice_date") WHERE deleted_at is null;--> statement-breakpoint
CREATE UNIQUE INDEX "invoice_workspace_id_job_form_id_index" ON "invoice" USING btree ("workspace_id","job_form_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE UNIQUE INDEX "invoice_workspace_id_quotation_id_index" ON "invoice" USING btree ("workspace_id","quotation_id") WHERE deleted_at is null;--> statement-breakpoint

-- Existing duplicates are data for the operator to reconcile, not rows to
-- erase. This script runs in one transaction; a duplicate rolls it back.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "invoice"
    WHERE "deleted_at" IS NULL
    GROUP BY "workspace_id", "quotation_id", "job_form_id", "subscription_id", "invoice_date"
    HAVING ("quotation_id" IS NOT NULL AND count(*) > 1)
      OR ("job_form_id" IS NOT NULL AND count(*) > 1)
      OR ("subscription_id" IS NOT NULL AND "invoice_date" IS NOT NULL AND count(*) > 1)
  ) THEN
    RAISE WARNING 'Live invoice duplicates by quotation, job form or subscription run prevent the unique indexes; PostgreSQL will report the conflicting key';
  END IF;
END $$;