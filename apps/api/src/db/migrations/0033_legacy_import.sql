CREATE TABLE "legacy_import" (
	"workspace_id" uuid NOT NULL,
	"source" text NOT NULL,
	"legacy_id" text NOT NULL,
	"record_id" uuid NOT NULL,
	"imported_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "legacy_import_workspace_id_source_legacy_id_pk" PRIMARY KEY("workspace_id","source","legacy_id")
);
