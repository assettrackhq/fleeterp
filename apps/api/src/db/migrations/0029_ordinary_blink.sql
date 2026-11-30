ALTER TABLE "workspace_profile" ADD COLUMN "bank_account_name" text;--> statement-breakpoint
ALTER TABLE "workspace_profile" ADD COLUMN "bank_account_number" text;--> statement-breakpoint
ALTER TABLE "workspace_profile" ADD COLUMN "bank_name" text;--> statement-breakpoint
ALTER TABLE "workspace_profile" ADD COLUMN "bank_branch" text;--> statement-breakpoint
ALTER TABLE "workspace_profile" ADD COLUMN "bank_bsb" text;--> statement-breakpoint
ALTER TABLE "workspace_profile" ADD COLUMN "document_terms" text;--> statement-breakpoint
ALTER TABLE "workspace_profile" ADD COLUMN "quotation_validity_days" integer DEFAULT 14 NOT NULL;