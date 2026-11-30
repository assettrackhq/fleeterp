CREATE TABLE "asset" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"external_ref" text,
	"asset_type_id" uuid NOT NULL,
	"customer_id" uuid,
	"name" text NOT NULL,
	"imei" text,
	"serial_number" text,
	"sim_card_id" uuid,
	"status" text DEFAULT 'in_stock' NOT NULL,
	"installed_at" timestamp with time zone,
	"properties" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	CONSTRAINT "asset_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
CREATE TABLE "customer" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"external_ref" text,
	"business_name" text NOT NULL,
	"trading_name" text,
	"status" text DEFAULT 'active' NOT NULL,
	"is_reseller" text DEFAULT 'no' NOT NULL,
	"reseller_id" uuid,
	"email" text,
	"phone" text,
	"tax_number" text,
	"billing_address" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	CONSTRAINT "customer_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
CREATE TABLE "customer_contact" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"name" text NOT NULL,
	"position" text,
	"email" text,
	"phone" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid
);
--> statement-breakpoint
CREATE TABLE "field_metadata" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"object_metadata_id" uuid NOT NULL,
	"name" text NOT NULL,
	"label" text NOT NULL,
	"description" text,
	"type" text NOT NULL,
	"icon" text,
	"is_nullable" boolean DEFAULT true NOT NULL,
	"is_unique" boolean DEFAULT false NOT NULL,
	"is_system" boolean DEFAULT false NOT NULL,
	"is_read_only" boolean DEFAULT false NOT NULL,
	"is_searchable" boolean DEFAULT false NOT NULL,
	"jsonb_column" text,
	"default_value" jsonb,
	"options" jsonb,
	"relation" jsonb,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	CONSTRAINT "field_metadata_objectMetadataId_name_unique" UNIQUE("object_metadata_id","name")
);
--> statement-breakpoint
CREATE TABLE "object_metadata" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"table_name" text NOT NULL,
	"name_singular" text NOT NULL,
	"name_plural" text NOT NULL,
	"label_singular" text NOT NULL,
	"label_plural" text NOT NULL,
	"description" text,
	"icon" text DEFAULT 'Table' NOT NULL,
	"is_system" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"label_identifier_field_name" text NOT NULL,
	"record_number_pattern" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	CONSTRAINT "object_metadata_workspaceId_namePlural_unique" UNIQUE("workspace_id","name_plural")
);
--> statement-breakpoint
CREATE TABLE "view" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"object_metadata_id" uuid NOT NULL,
	"name" text NOT NULL,
	"icon" text,
	"type" text DEFAULT 'TABLE' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"owner_id" uuid,
	"filters" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"sorts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"group_by_field_name" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid
);
--> statement-breakpoint
ALTER TABLE "asset" ADD CONSTRAINT "asset_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_contact" ADD CONSTRAINT "customer_contact_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_metadata" ADD CONSTRAINT "field_metadata_object_metadata_id_object_metadata_id_fk" FOREIGN KEY ("object_metadata_id") REFERENCES "public"."object_metadata"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "view" ADD CONSTRAINT "view_object_metadata_id_object_metadata_id_fk" FOREIGN KEY ("object_metadata_id") REFERENCES "public"."object_metadata"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "asset_workspace_id_customer_id_index" ON "asset" USING btree ("workspace_id","customer_id");--> statement-breakpoint
CREATE INDEX "asset_workspace_id_status_index" ON "asset" USING btree ("workspace_id","status");--> statement-breakpoint
CREATE INDEX "asset_workspace_id_imei_index" ON "asset" USING btree ("workspace_id","imei");--> statement-breakpoint
CREATE INDEX "asset_properties_index" ON "asset" USING gin ("properties");--> statement-breakpoint
CREATE INDEX "customer_workspace_id_status_index" ON "customer" USING btree ("workspace_id","status");--> statement-breakpoint
CREATE INDEX "customer_workspace_id_business_name_index" ON "customer" USING btree ("workspace_id","business_name");--> statement-breakpoint
CREATE INDEX "customer_contact_workspace_id_customer_id_index" ON "customer_contact" USING btree ("workspace_id","customer_id");--> statement-breakpoint
CREATE INDEX "field_metadata_workspace_id_object_metadata_id_index" ON "field_metadata" USING btree ("workspace_id","object_metadata_id");--> statement-breakpoint
CREATE INDEX "object_metadata_workspace_id_index" ON "object_metadata" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "view_workspace_id_object_metadata_id_index" ON "view" USING btree ("workspace_id","object_metadata_id");