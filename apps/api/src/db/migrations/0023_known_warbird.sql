CREATE TABLE "role" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"key" text NOT NULL,
	"label" text NOT NULL,
	"description" text,
	"has_full_access" boolean DEFAULT false NOT NULL,
	"is_editable" boolean DEFAULT true NOT NULL,
	"permissions" text[] DEFAULT '{}'::text[] NOT NULL,
	"record_actions" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp (3) with time zone,
	"deleted_by" uuid
);
--> statement-breakpoint
CREATE TABLE "role_object_permission" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"role_id" uuid NOT NULL,
	"object_metadata_id" uuid NOT NULL,
	"actions" text[] NOT NULL,
	CONSTRAINT "role_object_permission_roleId_objectMetadataId_unique" UNIQUE("role_id","object_metadata_id")
);
--> statement-breakpoint
ALTER TABLE "member" ADD COLUMN "deactivated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "role_object_permission" ADD CONSTRAINT "role_object_permission_role_id_role_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."role"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_object_permission" ADD CONSTRAINT "role_object_permission_object_metadata_id_object_metadata_id_fk" FOREIGN KEY ("object_metadata_id") REFERENCES "public"."object_metadata"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "role_workspace_id_key_index" ON "role" USING btree ("workspace_id","key") WHERE deleted_at is null;--> statement-breakpoint
-- Every existing workspace gets the Admin role its administrators already act
-- as, and the role names v1 hard-coded for them become that role's key. The
-- other default roles name catalogue objects, so `seedRoles` writes them.
INSERT INTO "role" ("workspace_id", "key", "label", "description", "has_full_access", "is_editable")
SELECT "id"::uuid, 'admin', 'Admin', 'Every permission on every object. The workspace always keeps one active member with it.', true, false
FROM "organization"
WHERE "id" ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';--> statement-breakpoint
UPDATE "member"
SET "role" = array_to_string(ARRAY(
  SELECT DISTINCT CASE WHEN "key" IN ('owner', 'workspaceAdmin') THEN 'admin' ELSE "key" END
  FROM unnest(string_to_array("role", ',')) AS "key"
), ',');
