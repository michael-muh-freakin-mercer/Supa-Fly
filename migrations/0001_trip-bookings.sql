CREATE TABLE "trip_booking_item" (
	"id" serial PRIMARY KEY NOT NULL,
	"trip_id" integer NOT NULL,
	"kind" text NOT NULL,
	"status" text NOT NULL,
	"summary" text NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date,
	"total_cents" integer NOT NULL,
	"currency" text NOT NULL,
	"commission_cents" integer,
	"prebook_id" text NOT NULL,
	"booking_id" text,
	"supplier_status" text,
	"confirmation" text,
	"refund_cents" integer,
	"error" text,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trip_booking" (
	"id" serial PRIMARY KEY NOT NULL,
	"reference" text NOT NULL,
	"mode" text NOT NULL,
	"traveler_name" text NOT NULL,
	"traveler_email" text NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "trip_booking_reference_unique" UNIQUE("reference")
);
--> statement-breakpoint
ALTER TABLE "trip_booking_item" ADD CONSTRAINT "trip_booking_item_trip_id_trip_booking_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trip_booking"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "trip_booking_item_trip_id_idx" ON "trip_booking_item" USING btree ("trip_id");