-- #83 device lifecycle. Legacy mapping is explicit and can be audited from this SQL.
-- active/idle -> installed; nonactive with a customer -> installed (the old
-- status cannot distinguish it from stock); nonactive without one -> in_stock.
-- damage -> under_repair; lost/disposed retain their meaning. No device is dropped.
ALTER TABLE "asset" ALTER COLUMN "status" SET DEFAULT 'installed';--> statement-breakpoint
ALTER TABLE "asset" ADD COLUMN "purchase_date" timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "asset" ADD COLUMN "last_stock_location_id" uuid;--> statement-breakpoint
ALTER TABLE "asset" ADD CONSTRAINT "asset_last_stock_location_id_asset_location_id_fk" FOREIGN KEY ("last_stock_location_id") REFERENCES "public"."asset_location"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset" ADD COLUMN "warranty_end_date" timestamp (3) with time zone;--> statement-breakpoint
UPDATE "asset" SET "status" = CASE
  WHEN "status" IN ('active', 'idle') THEN 'installed'
  WHEN "status" = 'nonactive' AND "customer_id" IS NULL THEN 'in_stock'
  WHEN "status" = 'nonactive' THEN 'installed'
  WHEN "status" = 'damage' THEN 'under_repair'
  ELSE "status"
END;--> statement-breakpoint
UPDATE "asset" SET "last_stock_location_id" = "asset_location_id"
WHERE "asset_location_id" IS NOT NULL;--> statement-breakpoint
-- A depot already stored on a stocked device is kept. Rows with none get an
-- explicit reassignment queue, rather than an invented physical warehouse.
INSERT INTO "asset_location" ("workspace_id", "name", "record_number")
SELECT "m"."workspace_id", 'Unassigned stock',
  'STOCK-' || left(md5("m"."workspace_id"::text), 12)
FROM "object_metadata" AS "m"
WHERE "m"."name_plural" = 'assets'
ON CONFLICT DO NOTHING;--> statement-breakpoint
UPDATE "asset_location" SET "deleted_at" = NULL, "deleted_by" = NULL
WHERE "name" = 'Unassigned stock';--> statement-breakpoint
WITH "fallback" AS (
  SELECT "workspace_id", (MIN("id"::text))::uuid AS "id"
  FROM "asset_location" WHERE "name" = 'Unassigned stock'
  GROUP BY "workspace_id"
)
UPDATE "asset" AS "candidate" SET "asset_location_id" = "fallback"."id",
  "last_stock_location_id" = "fallback"."id"
FROM "fallback"
WHERE "candidate"."workspace_id" = "fallback"."workspace_id"
  AND "candidate"."status" = 'in_stock'
  AND "candidate"."asset_location_id" IS NULL;--> statement-breakpoint
UPDATE "asset" SET "vehicle_ref_name" = NULL, "customer_division_id" = NULL
WHERE "status" = 'in_stock';--> statement-breakpoint
-- An installed device no longer has a stock location. Customer ownership is
-- retained, even for a legacy row that had no customer recorded.
UPDATE "asset" SET "asset_location_id" = NULL WHERE "status" = 'installed';--> statement-breakpoint
-- Existing workspaces receive the new status choices and warranty filter too.
UPDATE "field_metadata" SET
  "default_value" = '"installed"',
  "options" = jsonb_build_array(
    '{"value":"in_stock","label":"In stock","tone":"pending","position":0}',
    '{"value":"installed","label":"Installed","tone":"active","position":1}',
    '{"value":"under_repair","label":"Under repair","tone":"progress","position":2}',
    '{"value":"lost","label":"Lost","tone":"danger","position":3}',
    '{"value":"disposed","label":"Disposed","tone":"archived","position":4}'
  )
WHERE "name" = 'status' AND "object_metadata_id" IN (
  SELECT "id" FROM "object_metadata" WHERE "name_plural" = 'assets'
);--> statement-breakpoint
-- Correct an older partially seeded customer selector to its real relation.
UPDATE "field_metadata" SET
  "type" = 'RELATION_TO_ONE',
  "relation" = '{"targetObjectName":"customers","targetFieldName":"id","onDelete":"RESTRICT","scope":null}'
WHERE "name" = 'customerId' AND "type" <> 'RELATION_TO_ONE'
  AND "object_metadata_id" IN (
    SELECT "id" FROM "object_metadata" WHERE "name_plural" = 'assets'
  );--> statement-breakpoint
-- Shared views keep any additional filters while moving legacy status tokens
-- to their new physical meaning. `nonactive` has no customer distinction in a
-- saved filter, so the normal asset list uses its stock interpretation.
WITH "expanded" AS (
  SELECT "v"."id", "f"."value" AS "filter", "f"."ordinality",
    CASE
      WHEN "f"."value"->>'fieldName' <> 'status' THEN NULL
      WHEN "f"."value"->'value' ? 'nonactive'
        AND "f"."value"->'value' ?| ARRAY['active', 'idle'] THEN 'installed'
      WHEN "f"."value"->'value' ? 'nonactive' THEN 'in_stock'
      WHEN "f"."value"->'value' ? 'damage' THEN 'under_repair'
      WHEN "f"."value"->'value' ?| ARRAY['active', 'idle'] THEN 'installed'
      ELSE NULL
    END AS "replacement"
  FROM "view" AS "v"
  CROSS JOIN LATERAL jsonb_array_elements("v"."filters")
    WITH ORDINALITY AS "f"("value", "ordinality")
  WHERE "v"."owner_id" IS NULL
    AND "v"."filters"::text ~ '"(active|nonactive|idle|damage)"'
    AND "v"."object_metadata_id" IN (
      SELECT "id" FROM "object_metadata" WHERE "name_plural" = 'assets'
    )
), "migrated" AS (
  SELECT "id", jsonb_agg(
    CASE WHEN "replacement" IS NULL THEN "filter"
      ELSE jsonb_set("filter", '{value}', to_jsonb("replacement"))
    END ORDER BY "ordinality"
  ) AS "filters"
  FROM "expanded" GROUP BY "id"
)
UPDATE "view" AS "v" SET "filters" = "migrated"."filters"
FROM "migrated" WHERE "v"."id" = "migrated"."id";--> statement-breakpoint
UPDATE "view" SET
  "name" = CASE "name"
    WHEN 'Nonactive' THEN 'In stock' WHEN 'Damage' THEN 'Under repair'
    WHEN 'Active' THEN 'Installed' WHEN 'Idle' THEN 'Installed' ELSE "name"
  END,
  "is_default" = "name" = 'In stock'
WHERE "owner_id" IS NULL
  AND "name" IN ('Active', 'Nonactive', 'Idle', 'Damage', 'In stock', 'Installed', 'Under repair')
  AND "object_metadata_id" IN (SELECT "id" FROM "object_metadata" WHERE "name_plural" = 'assets');--> statement-breakpoint
UPDATE "field_metadata" SET "label" = 'Storage location'
WHERE "name" = 'assetLocationId'
  AND "object_metadata_id" IN (SELECT "id" FROM "object_metadata" WHERE "name_plural" = 'assets');--> statement-breakpoint
INSERT INTO "field_metadata" (
  "workspace_id", "object_metadata_id", "name", "label", "type",
  "is_nullable", "is_system", "is_read_only", "position",
  "default_value", "relation"
)
SELECT "workspace_id", "id", 'customerId', 'Customer', 'RELATION_TO_ONE',
  true, true, false, 6, NULL,
  '{"targetObjectName":"customers","targetFieldName":"id","onDelete":"RESTRICT","scope":null}'
FROM "object_metadata" WHERE "name_plural" = 'assets'
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "field_metadata" (
  "workspace_id", "object_metadata_id", "name", "label", "type",
  "is_nullable", "is_system", "is_read_only", "position",
  "default_value", "relation"
)
SELECT "workspace_id", "id", 'purchaseDate', 'Purchase date', 'DATE',
  true, true, false, 12, NULL, NULL
FROM "object_metadata" WHERE "name_plural" = 'assets'
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "field_metadata" (
  "workspace_id", "object_metadata_id", "name", "label", "type",
  "is_nullable", "is_system", "is_read_only", "position",
  "default_value", "relation"
)
SELECT "workspace_id", "id", 'warrantyEndDate', 'Warranty end date', 'DATE',
  true, true, false, 13, NULL, NULL
FROM "object_metadata" WHERE "name_plural" = 'assets'
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "field_metadata" (
  "workspace_id", "object_metadata_id", "name", "label", "type",
  "is_nullable", "is_system", "is_read_only", "position", "relation"
)
SELECT "workspace_id", "id", 'lastStockLocationId', 'Last stock location',
  'RELATION_TO_ONE', true, true, true, 17,
  '{"targetObjectName":"asset-locations","targetFieldName":"id","onDelete":"SET_NULL","scope":null}'
FROM "object_metadata" WHERE "name_plural" = 'assets'
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "view" ("workspace_id", "object_metadata_id", "name", "position", "filters", "fields")
SELECT "m"."workspace_id", "m"."id", 'Warranty ending within 90 days', 5,
  '[{"id":"warrantyEndDate-warranty-ending-within-90-days","fieldName":"warrantyEndDate","operator":"inNextDays","value":90}]',
  COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'fieldName', "f"."name", 'isVisible', true,
      'position', "columns"."position", 'width', NULL
    ) ORDER BY "columns"."position")
    FROM (VALUES
      ('serialNumber', 0), ('assetNameId', 1), ('customerId', 2),
      ('status', 3), ('warrantyEndDate', 4)
    ) AS "columns" ("name", "position")
    JOIN "field_metadata" AS "f" ON "f"."object_metadata_id" = "m"."id"
      AND "f"."name" = "columns"."name"
  ), '[]')
FROM "object_metadata" AS "m" WHERE "m"."name_plural" = 'assets'
  AND NOT EXISTS (
    SELECT 1 FROM "view" AS "existing"
    WHERE "existing"."object_metadata_id" = "m"."id"
      AND "existing"."name" = 'Warranty ending within 90 days'
  )
ON CONFLICT DO NOTHING;--> statement-breakpoint
