ALTER TABLE "subscription" ADD COLUMN "contract_id" uuid;--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_contract_id_contract_id_fk" FOREIGN KEY ("contract_id") REFERENCES "public"."contract"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- An existing plan is taken to be sold under its customer's contract in force
-- today, which is the one a new plan is given.
UPDATE "subscription" s SET "contract_id" = (
  SELECT c."id" FROM "contract" c
  WHERE c."workspace_id" = s."workspace_id"
    AND c."customer_id" = s."customer_id"
    AND c."status" = 'active'
    AND c."deleted_at" IS NULL
    AND (c."start_date" IS NULL OR c."start_date" <= now())
    AND (c."end_date" IS NULL OR c."end_date" >= now())
  ORDER BY c."created_at" DESC
  LIMIT 1
);
