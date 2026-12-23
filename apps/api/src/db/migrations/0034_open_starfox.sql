ALTER TABLE "asset" RENAME COLUMN "sim_card_imei" TO "sim_card_iccid";--> statement-breakpoint
ALTER TABLE "sim_card" RENAME COLUMN "imei" TO "iccid";--> statement-breakpoint
DROP INDEX "asset_workspace_id_sim_card_imei_index";--> statement-breakpoint
DROP INDEX "asset_sim_card_imei_trgm";--> statement-breakpoint
DROP INDEX "sim_card_workspace_id_imei_index";--> statement-breakpoint
DROP INDEX "sim_card_imei_trgm";--> statement-breakpoint
CREATE INDEX "asset_workspace_id_sim_card_iccid_index" ON "asset" USING btree ("workspace_id","sim_card_iccid") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "asset_sim_card_iccid_trgm" ON "asset" USING gin ("sim_card_iccid" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "sim_card_workspace_id_iccid_index" ON "sim_card" USING btree ("workspace_id","iccid") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "sim_card_iccid_trgm" ON "sim_card" USING gin ("iccid" gin_trgm_ops);--> statement-breakpoint
-- Column renames preserve record values. Keep the API metadata and saved views
-- aligned too: a stale field name prevents the UI from reading the renamed
-- column even though the underlying data is intact.
UPDATE "field_metadata" AS f
SET "name" = 'iccid', "label" = 'ICCID'
FROM "object_metadata" AS o
WHERE f."object_metadata_id" = o."id"
  AND o."table_name" = 'sim_card'
  AND f."name" = 'imei';--> statement-breakpoint
UPDATE "field_metadata" AS f
SET "name" = 'simCardIccid', "label" = 'SIM card ICCID'
FROM "object_metadata" AS o
WHERE f."object_metadata_id" = o."id"
  AND o."table_name" = 'asset'
  AND f."name" = 'simCardImei';--> statement-breakpoint
UPDATE "view" AS v
SET
  "fields" = (
    SELECT COALESCE(jsonb_agg(
      CASE WHEN item.value->>'fieldName' = 'simCardImei'
        THEN jsonb_set(item.value, '{fieldName}', '"simCardIccid"'::jsonb)
        ELSE item.value
      END ORDER BY item.position
    ), '[]'::jsonb)
    FROM jsonb_array_elements(v."fields") WITH ORDINALITY AS item(value, position)
  ),
  "filters" = (
    SELECT COALESCE(jsonb_agg(
      CASE WHEN item.value->>'fieldName' = 'simCardImei'
        THEN jsonb_set(item.value, '{fieldName}', '"simCardIccid"'::jsonb)
        ELSE item.value
      END ORDER BY item.position
    ), '[]'::jsonb)
    FROM jsonb_array_elements(v."filters") WITH ORDINALITY AS item(value, position)
  ),
  "sorts" = (
    SELECT COALESCE(jsonb_agg(
      CASE WHEN item.value->>'fieldName' = 'simCardImei'
        THEN jsonb_set(item.value, '{fieldName}', '"simCardIccid"'::jsonb)
        ELSE item.value
      END ORDER BY item.position
    ), '[]'::jsonb)
    FROM jsonb_array_elements(v."sorts") WITH ORDINALITY AS item(value, position)
  ),
  "group_by_field_name" = CASE WHEN v."group_by_field_name" = 'simCardImei'
    THEN 'simCardIccid' ELSE v."group_by_field_name" END
FROM "object_metadata" AS o
WHERE v."object_metadata_id" = o."id" AND o."table_name" = 'asset';--> statement-breakpoint
UPDATE "view" AS v
SET
  "fields" = (
    SELECT COALESCE(jsonb_agg(
      CASE WHEN item.value->>'fieldName' = 'imei'
        THEN jsonb_set(item.value, '{fieldName}', '"iccid"'::jsonb)
        ELSE item.value
      END ORDER BY item.position
    ), '[]'::jsonb)
    FROM jsonb_array_elements(v."fields") WITH ORDINALITY AS item(value, position)
  ),
  "filters" = (
    SELECT COALESCE(jsonb_agg(
      CASE WHEN item.value->>'fieldName' = 'imei'
        THEN jsonb_set(item.value, '{fieldName}', '"iccid"'::jsonb)
        ELSE item.value
      END ORDER BY item.position
    ), '[]'::jsonb)
    FROM jsonb_array_elements(v."filters") WITH ORDINALITY AS item(value, position)
  ),
  "sorts" = (
    SELECT COALESCE(jsonb_agg(
      CASE WHEN item.value->>'fieldName' = 'imei'
        THEN jsonb_set(item.value, '{fieldName}', '"iccid"'::jsonb)
        ELSE item.value
      END ORDER BY item.position
    ), '[]'::jsonb)
    FROM jsonb_array_elements(v."sorts") WITH ORDINALITY AS item(value, position)
  ),
  "group_by_field_name" = CASE WHEN v."group_by_field_name" = 'imei'
    THEN 'iccid' ELSE v."group_by_field_name" END
FROM "object_metadata" AS o
WHERE v."object_metadata_id" = o."id" AND o."table_name" = 'sim_card';