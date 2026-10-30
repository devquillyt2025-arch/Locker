ALTER TYPE "locker"."card_type" ADD VALUE 'personal' BEFORE 'id_doc';--> statement-breakpoint
ALTER TYPE "locker"."card_type" ADD VALUE 'payment_card' BEFORE 'insurance';--> statement-breakpoint
CREATE TABLE "locker"."vaults" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"kdf" text NOT NULL,
	"iterations" integer NOT NULL,
	"salt" text NOT NULL,
	"check_iv" text NOT NULL,
	"check_value" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
