CREATE TABLE "asset_type" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"name" text NOT NULL,
	"notes" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp (3) with time zone,
	"deleted_by" uuid,
	CONSTRAINT "asset_type_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number"),
	CONSTRAINT "asset_type_workspaceId_name_unique" UNIQUE("workspace_id","name")
);
--> statement-breakpoint
CREATE TABLE "price_level" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"name" text NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"notes" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp (3) with time zone,
	"deleted_by" uuid,
	CONSTRAINT "price_level_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number"),
	CONSTRAINT "price_level_workspaceId_name_unique" UNIQUE("workspace_id","name")
);
--> statement-breakpoint
CREATE TABLE "task_type" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"name" text NOT NULL,
	"form_prefix" text NOT NULL,
	"with_asset" boolean DEFAULT true NOT NULL,
	"asset_action" text DEFAULT 'none' NOT NULL,
	"notes" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp (3) with time zone,
	"deleted_by" uuid,
	CONSTRAINT "task_type_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number"),
	CONSTRAINT "task_type_workspaceId_name_unique" UNIQUE("workspace_id","name")
);
--> statement-breakpoint
CREATE TABLE "product_price" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"product_id" uuid NOT NULL,
	"price_level_id" uuid NOT NULL,
	"price" jsonb NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp (3) with time zone,
	"deleted_by" uuid,
	CONSTRAINT "product_price_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
ALTER TABLE "asset" ADD COLUMN "asset_type_id" uuid;--> statement-breakpoint
ALTER TABLE "contract_line" ADD COLUMN "asset_type_id" uuid;--> statement-breakpoint
ALTER TABLE "contract_line" ADD COLUMN "price_level_id" uuid;--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "price_level_id" uuid;--> statement-breakpoint
ALTER TABLE "invoice_line" ADD COLUMN "asset_type_id" uuid;--> statement-breakpoint
ALTER TABLE "invoice_line" ADD COLUMN "price_level_id" uuid;--> statement-breakpoint
ALTER TABLE "job_form" ADD COLUMN "task_type_id" uuid;--> statement-breakpoint
ALTER TABLE "quotation_line" ADD COLUMN "asset_type_id" uuid;--> statement-breakpoint
ALTER TABLE "quotation_line" ADD COLUMN "price_level_id" uuid;--> statement-breakpoint
ALTER TABLE "subscription_line" ADD COLUMN "asset_type_id" uuid;--> statement-breakpoint
ALTER TABLE "subscription_line" ADD COLUMN "price_level_id" uuid;--> statement-breakpoint
ALTER TABLE "product_price" ADD CONSTRAINT "product_price_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_price" ADD CONSTRAINT "product_price_price_level_id_price_level_id_fk" FOREIGN KEY ("price_level_id") REFERENCES "public"."price_level"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "price_level_one_default" ON "price_level" USING btree ("workspace_id") WHERE is_default and deleted_at is null;--> statement-breakpoint
CREATE UNIQUE INDEX "product_price_product_id_price_level_id_index" ON "product_price" USING btree ("product_id","price_level_id") WHERE deleted_at is null;--> statement-breakpoint
ALTER TABLE "asset" ADD CONSTRAINT "asset_asset_type_id_asset_type_id_fk" FOREIGN KEY ("asset_type_id") REFERENCES "public"."asset_type"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_line" ADD CONSTRAINT "contract_line_asset_type_id_asset_type_id_fk" FOREIGN KEY ("asset_type_id") REFERENCES "public"."asset_type"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_line" ADD CONSTRAINT "contract_line_price_level_id_price_level_id_fk" FOREIGN KEY ("price_level_id") REFERENCES "public"."price_level"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer" ADD CONSTRAINT "customer_price_level_id_price_level_id_fk" FOREIGN KEY ("price_level_id") REFERENCES "public"."price_level"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_line" ADD CONSTRAINT "invoice_line_asset_type_id_asset_type_id_fk" FOREIGN KEY ("asset_type_id") REFERENCES "public"."asset_type"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_line" ADD CONSTRAINT "invoice_line_price_level_id_price_level_id_fk" FOREIGN KEY ("price_level_id") REFERENCES "public"."price_level"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_form" ADD CONSTRAINT "job_form_task_type_id_task_type_id_fk" FOREIGN KEY ("task_type_id") REFERENCES "public"."task_type"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation_line" ADD CONSTRAINT "quotation_line_asset_type_id_asset_type_id_fk" FOREIGN KEY ("asset_type_id") REFERENCES "public"."asset_type"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation_line" ADD CONSTRAINT "quotation_line_price_level_id_price_level_id_fk" FOREIGN KEY ("price_level_id") REFERENCES "public"."price_level"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_line" ADD CONSTRAINT "subscription_line_asset_type_id_asset_type_id_fk" FOREIGN KEY ("asset_type_id") REFERENCES "public"."asset_type"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_line" ADD CONSTRAINT "subscription_line_price_level_id_price_level_id_fk" FOREIGN KEY ("price_level_id") REFERENCES "public"."price_level"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
-- The price levels, asset types and task types were select options until now.
-- Every workspace that has records gets the rows the options named (the same
-- defaults `seedLookups` writes for a new one), and every record is pointed at
-- the row its old value named. The old columns go in the next migration.
INSERT INTO "price_level" ("workspace_id", "record_number", "name", "is_default")
SELECT w."workspace_id", 'TP-LV' || lpad(l.n::text, 5, '0'), l.name, l.n = 1
FROM (
  SELECT "workspace_id" FROM "object_metadata"
  UNION SELECT "workspace_id" FROM "customer"
  UNION SELECT "workspace_id" FROM "asset"
  UNION SELECT "workspace_id" FROM "job_form"
  UNION SELECT "workspace_id" FROM "product"
) w
CROSS JOIN (VALUES (1, 'Retail'), (2, 'Level 2'), (3, 'Level 3'), (4, 'Level 4'), (5, 'Level 5')) AS l(n, name)
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "asset_type" ("workspace_id", "record_number", "name")
SELECT w."workspace_id", 'TP-AT' || lpad(t.n::text, 5, '0'), t.name
FROM (
  SELECT "workspace_id" FROM "object_metadata"
  UNION SELECT "workspace_id" FROM "customer"
  UNION SELECT "workspace_id" FROM "asset"
  UNION SELECT "workspace_id" FROM "job_form"
  UNION SELECT "workspace_id" FROM "product"
) w
CROSS JOIN (VALUES
  (1, 'Standard Tracker'), (2, 'Tracking Sim Only'), (3, 'Satellite Tracker'),
  (4, 'Data Sim Only'), (5, 'Personal Tracker'), (6, 'ADAS Camera'),
  (7, 'Solar Tracker'), (8, 'Dual Dash Camera'), (9, 'Laminate')
) AS t(n, name)
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "task_type" ("workspace_id", "record_number", "name", "form_prefix", "with_asset", "asset_action")
SELECT w."workspace_id", 'TP-TT' || lpad(t.n::text, 5, '0'), t.name, t.prefix, t.with_asset, t.action
FROM (
  SELECT "workspace_id" FROM "object_metadata"
  UNION SELECT "workspace_id" FROM "customer"
  UNION SELECT "workspace_id" FROM "asset"
  UNION SELECT "workspace_id" FROM "job_form"
  UNION SELECT "workspace_id" FROM "product"
) w
CROSS JOIN (VALUES
  (1, 'New Installation', 'NEW', true, 'install'),
  (2, 'Service Check', 'SRC', true, 'service'),
  (3, 'Removal', 'RMV', true, 'remove'),
  (4, 'Transfer', 'TRF', true, 'transfer'),
  (5, 'Reinstallation', 'RIN', true, 'reinstall'),
  (6, 'Other Task', 'OTH', false, 'none')
) AS t(n, name, prefix, with_asset, action)
ON CONFLICT DO NOTHING;--> statement-breakpoint
-- An old value is the row's name in snake case: `level_2` is "Level 2",
-- `adas_camera` is "ADAS Camera". Only "Other Task" was ever spelt differently.
UPDATE "customer" c SET "price_level_id" = l."id"
FROM "price_level" l
WHERE l."workspace_id" = c."workspace_id" AND lower(l."name") = replace(c."price_level", '_', ' ');--> statement-breakpoint
UPDATE "asset" a SET "asset_type_id" = t."id"
FROM "asset_type" t
WHERE t."workspace_id" = a."workspace_id" AND lower(t."name") = replace(a."asset_type", '_', ' ');--> statement-breakpoint
UPDATE "job_form" j SET "task_type_id" = t."id"
FROM "task_type" t
WHERE t."workspace_id" = j."workspace_id"
  AND lower(t."name") = CASE j."task_type" WHEN 'other' THEN 'other task' ELSE replace(j."task_type", '_', ' ') END;--> statement-breakpoint
DO $$
DECLARE line_table text;
BEGIN
  FOREACH line_table IN ARRAY ARRAY['quotation_line', 'invoice_line', 'contract_line', 'subscription_line'] LOOP
    EXECUTE format(
      'UPDATE %I x SET price_level_id = l.id FROM price_level l
       WHERE l.workspace_id = x.workspace_id AND lower(l.name) = replace(x.price_level, ''_'', '' '')',
      line_table);
    EXECUTE format(
      'UPDATE %I x SET asset_type_id = t.id FROM asset_type t
       WHERE t.workspace_id = x.workspace_id AND lower(t.name) = replace(x.asset_type, ''_'', '' '')',
      line_table);
  END LOOP;
END $$;--> statement-breakpoint
-- The Selling Price grid: one row per level other than the default, whose
-- price stays on the product.
INSERT INTO "product_price" ("workspace_id", "record_number", "product_id", "price_level_id", "price")
SELECT p."workspace_id",
  'TP-PP' || lpad(row_number() OVER (PARTITION BY p."workspace_id" ORDER BY p."record_number", l."record_number")::text, 6, '0'),
  p."id", l."id", e.value
FROM "product" p
CROSS JOIN LATERAL jsonb_each(p."prices") AS e(key, value)
JOIN "price_level" l
  ON l."workspace_id" = p."workspace_id" AND lower(l."name") = replace(e.key, '_', ' ') AND NOT l."is_default";
