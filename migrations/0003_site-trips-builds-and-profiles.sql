CREATE TABLE "traveler_profile" (
	"id" text PRIMARY KEY NOT NULL,
	"answers" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trip_build" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"cache_key" text NOT NULL,
	"profile_id" text,
	"status" text NOT NULL,
	"request" jsonb NOT NULL,
	"progress" jsonb NOT NULL,
	"result" jsonb,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "trip_booking_item" ADD COLUMN "transaction_id" text;--> statement-breakpoint
ALTER TABLE "trip_booking_item" ADD COLUMN "secret_key" text;--> statement-breakpoint
ALTER TABLE "trip_booking_item" ADD COLUMN "hold_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "trip_booking_item" ADD COLUMN "paid_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "trip_booking" ADD COLUMN "site_status" text;--> statement-breakpoint
ALTER TABLE "trip_booking" ADD COLUMN "details" jsonb;--> statement-breakpoint
ALTER TABLE "trip_booking" ADD COLUMN "contact" jsonb;--> statement-breakpoint
CREATE INDEX "trip_build_cache_key_idx" ON "trip_build" USING btree ("cache_key");--> statement-breakpoint
CREATE UNIQUE INDEX "trip_booking_item_trip_kind_idx" ON "trip_booking_item" USING btree ("trip_id","kind");