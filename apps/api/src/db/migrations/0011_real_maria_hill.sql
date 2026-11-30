CREATE TABLE "activity_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"object_name" text NOT NULL,
	"record_id" uuid NOT NULL,
	"action" text NOT NULL,
	"changes" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"actor_id" uuid,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "activity_log_workspace_id_object_name_record_id_index" ON "activity_log" USING btree ("workspace_id","object_name","record_id");--> statement-breakpoint
CREATE INDEX "activity_log_workspace_id_at_index" ON "activity_log" USING btree ("workspace_id","at");