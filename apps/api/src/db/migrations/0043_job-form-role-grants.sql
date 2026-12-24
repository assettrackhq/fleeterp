-- Upgrade existing workspaces to the job-assignment capabilities exactly once.
-- The role seeder must not restore any grants an administrator later revokes.
UPDATE "role"
SET "permissions" = "permissions" || ARRAY(
  SELECT "capability"
  FROM unnest(ARRAY['jobForm.readAll', 'jobForm.myJobs', 'jobForm.assign']::text[]) AS "grants"("capability")
  WHERE "capability" <> ALL("role"."permissions")
)
WHERE "key" = 'adminSales' AND "deleted_at" IS NULL;--> statement-breakpoint
UPDATE "role"
SET "permissions" = "permissions" || ARRAY(
  SELECT "capability"
  FROM unnest(ARRAY['jobForm.readAll', 'jobForm.myJobs']::text[]) AS "grants"("capability")
  WHERE "capability" <> ALL("role"."permissions")
)
WHERE "key" IN ('adminBilling', 'systemSupport') AND "deleted_at" IS NULL;--> statement-breakpoint
UPDATE "role"
SET "permissions" = "permissions" || ARRAY(
  SELECT "capability"
  FROM unnest(ARRAY['jobForm.complete', 'jobForm.changeStatus', 'jobForm.myJobs']::text[]) AS "grants"("capability")
  WHERE "capability" <> ALL("role"."permissions")
)
WHERE "key" = 'technician' AND "deleted_at" IS NULL;--> statement-breakpoint
-- #135 incorrectly exposed SIM costs to the new field role. Remove only that
-- specific override; catalogue exports, custom roles and other grants stay put.
DELETE FROM "role_object_permission"
WHERE "id" IN (
  SELECT "grant"."id"
  FROM "role_object_permission" AS "grant"
  INNER JOIN "role" ON "role"."id" = "grant"."role_id"
  INNER JOIN "object_metadata" ON "object_metadata"."id" = "grant"."object_metadata_id"
  WHERE "role"."key" = 'technician'
    AND "object_metadata"."name_plural" = 'sim-cards'
);
