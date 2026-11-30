ALTER TABLE "task_type" ADD COLUMN "billed_as_product_id" uuid;--> statement-breakpoint
ALTER TABLE "task_type" ADD CONSTRAINT "task_type_billed_as_product_id_product_id_fk" FOREIGN KEY ("billed_as_product_id") REFERENCES "public"."product"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- The demo service products, where a workspace has them: the same links the
-- seed writes (seedLookups TASK_TYPES). A workspace without these aliases keeps
-- the column empty until someone picks a product on the task type.
UPDATE "task_type" AS t SET "billed_as_product_id" = p."id"
FROM "product" AS p
WHERE p."workspace_id" = t."workspace_id"
  AND p."deleted_at" IS NULL
  AND t."billed_as_product_id" IS NULL
  AND p."alias" = CASE t."name"
    WHEN 'New Installation' THEN 'INSTD'
    WHEN 'Service Check' THEN 'SVC'
    WHEN 'Removal' THEN 'RMTR'
    WHEN 'Transfer' THEN 'RMTR'
    WHEN 'Reinstallation' THEN 'INSTD'
  END;
