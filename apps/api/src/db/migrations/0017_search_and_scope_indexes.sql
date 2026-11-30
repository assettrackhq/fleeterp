DROP INDEX "activity_log_workspace_id_object_name_record_id_index";--> statement-breakpoint
DROP INDEX "asset_workspace_id_customer_id_index";--> statement-breakpoint
DROP INDEX "asset_workspace_id_status_index";--> statement-breakpoint
DROP INDEX "asset_workspace_id_imei_index";--> statement-breakpoint
DROP INDEX "asset_workspace_id_sim_card_imei_index";--> statement-breakpoint
DROP INDEX "asset_workspace_id_asset_name_id_index";--> statement-breakpoint
DROP INDEX "customer_workspace_id_status_index";--> statement-breakpoint
DROP INDEX "customer_workspace_id_business_name_index";--> statement-breakpoint
DROP INDEX "customer_workspace_id_reseller_id_index";--> statement-breakpoint
DROP INDEX "customer_contact_workspace_id_customer_id_index";--> statement-breakpoint
DROP INDEX "customer_division_workspace_id_customer_id_index";--> statement-breakpoint
DROP INDEX "job_form_workspace_id_status_job_date_index";--> statement-breakpoint
DROP INDEX "job_form_workspace_id_customer_id_index";--> statement-breakpoint
DROP INDEX "job_form_workspace_id_type_index";--> statement-breakpoint
DROP INDEX "sim_card_type_workspace_id_provider_id_index";--> statement-breakpoint
DROP INDEX "sim_card_activation_workspace_id_status_index";--> statement-breakpoint
DROP INDEX "sim_card_deactivation_workspace_id_status_index";--> statement-breakpoint
DROP INDEX "sim_card_receive_workspace_id_status_index";--> statement-breakpoint
DROP INDEX "sim_card_workspace_id_status_index";--> statement-breakpoint
DROP INDEX "sim_card_workspace_id_imei_index";--> statement-breakpoint
DROP INDEX "sim_card_workspace_id_asset_id_index";--> statement-breakpoint
DROP INDEX "sim_card_workspace_id_sim_card_activation_id_index";--> statement-breakpoint
DROP INDEX "sim_card_workspace_id_sim_card_deactivation_id_index";--> statement-breakpoint
CREATE INDEX "activity_log_workspace_id_object_name_record_id_at_index" ON "activity_log" USING btree ("workspace_id","object_name","record_id","at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "asset_workspace_id_created_at_id_index" ON "asset" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "asset_workspace_id_asset_location_id_index" ON "asset" USING btree ("workspace_id","asset_location_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "asset_workspace_id_customer_division_id_index" ON "asset" USING btree ("workspace_id","customer_division_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "asset_workspace_id_sim_provider_id_index" ON "asset" USING btree ("workspace_id","sim_provider_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "asset_record_number_trgm" ON "asset" USING gin ("record_number" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "asset_vehicle_ref_name_trgm" ON "asset" USING gin ("vehicle_ref_name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "asset_serial_number_trgm" ON "asset" USING gin ("serial_number" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "asset_imei_trgm" ON "asset" USING gin ("imei" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "asset_sim_card_imei_trgm" ON "asset" USING gin ("sim_card_imei" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "customer_workspace_id_created_at_id_index" ON "customer" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "customer_contact_workspace_id_created_at_id_index" ON "customer_contact" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "customer_division_workspace_id_created_at_id_index" ON "customer_division" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "job_form_workspace_id_created_at_id_index" ON "job_form" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "job_form_workspace_id_old_asset_id_index" ON "job_form" USING btree ("workspace_id","old_asset_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "job_form_workspace_id_new_asset_id_index" ON "job_form" USING btree ("workspace_id","new_asset_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "job_form_record_number_trgm" ON "job_form" USING gin ("record_number" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "job_form_vehicle_no_trgm" ON "job_form" USING gin ("vehicle_no" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "sim_card_activation_workspace_id_created_at_id_index" ON "sim_card_activation" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "sim_card_deactivation_workspace_id_created_at_id_index" ON "sim_card_deactivation" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "sim_card_receive_workspace_id_created_at_id_index" ON "sim_card_receive" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "sim_card_workspace_id_created_at_id_index" ON "sim_card" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "sim_card_workspace_id_sim_card_receive_id_index" ON "sim_card" USING btree ("workspace_id","sim_card_receive_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "sim_card_workspace_id_provider_id_index" ON "sim_card" USING btree ("workspace_id","provider_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "sim_card_workspace_id_sim_type_id_index" ON "sim_card" USING btree ("workspace_id","sim_type_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "sim_card_record_number_trgm" ON "sim_card" USING gin ("record_number" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "sim_card_serial_number_trgm" ON "sim_card" USING gin ("serial_number" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "sim_card_imei_trgm" ON "sim_card" USING gin ("imei" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "asset_workspace_id_customer_id_index" ON "asset" USING btree ("workspace_id","customer_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "asset_workspace_id_status_index" ON "asset" USING btree ("workspace_id","status") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "asset_workspace_id_imei_index" ON "asset" USING btree ("workspace_id","imei") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "asset_workspace_id_sim_card_imei_index" ON "asset" USING btree ("workspace_id","sim_card_imei") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "asset_workspace_id_asset_name_id_index" ON "asset" USING btree ("workspace_id","asset_name_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "customer_workspace_id_status_index" ON "customer" USING btree ("workspace_id","status") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "customer_workspace_id_business_name_index" ON "customer" USING btree ("workspace_id","business_name") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "customer_workspace_id_reseller_id_index" ON "customer" USING btree ("workspace_id","reseller_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "customer_contact_workspace_id_customer_id_index" ON "customer_contact" USING btree ("workspace_id","customer_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "customer_division_workspace_id_customer_id_index" ON "customer_division" USING btree ("workspace_id","customer_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "job_form_workspace_id_status_job_date_index" ON "job_form" USING btree ("workspace_id","status","job_date") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "job_form_workspace_id_customer_id_index" ON "job_form" USING btree ("workspace_id","customer_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "job_form_workspace_id_type_index" ON "job_form" USING btree ("workspace_id","type") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "sim_card_type_workspace_id_provider_id_index" ON "sim_card_type" USING btree ("workspace_id","provider_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "sim_card_activation_workspace_id_status_index" ON "sim_card_activation" USING btree ("workspace_id","status") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "sim_card_deactivation_workspace_id_status_index" ON "sim_card_deactivation" USING btree ("workspace_id","status") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "sim_card_receive_workspace_id_status_index" ON "sim_card_receive" USING btree ("workspace_id","status") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "sim_card_workspace_id_status_index" ON "sim_card" USING btree ("workspace_id","status") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "sim_card_workspace_id_imei_index" ON "sim_card" USING btree ("workspace_id","imei") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "sim_card_workspace_id_asset_id_index" ON "sim_card" USING btree ("workspace_id","asset_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "sim_card_workspace_id_sim_card_activation_id_index" ON "sim_card" USING btree ("workspace_id","sim_card_activation_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "sim_card_workspace_id_sim_card_deactivation_id_index" ON "sim_card" USING btree ("workspace_id","sim_card_deactivation_id") WHERE deleted_at is null;