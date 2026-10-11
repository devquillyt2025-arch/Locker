CREATE TABLE "locker"."documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"path" text NOT NULL,
	"name" text NOT NULL,
	"folder" text DEFAULT '' NOT NULL,
	"top" text DEFAULT '' NOT NULL,
	"ext" text DEFAULT '' NOT NULL,
	"kind" text DEFAULT 'other' NOT NULL,
	"size" bigint DEFAULT 0 NOT NULL,
	"modified" bigint DEFAULT 0 NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"original" text,
	"absolute_path" text DEFAULT '' NOT NULL,
	"drive_file_id" text,
	"drive_url" text,
	"uploaded_at" timestamp with time zone,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "locker"."documents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE UNIQUE INDEX "documents_user_path_idx" ON "locker"."documents" USING btree ("user_id","path");--> statement-breakpoint
CREATE POLICY "owner_crud" ON "locker"."documents" AS PERMISSIVE FOR ALL TO "authenticated" USING ((select auth.uid()) = "locker"."documents"."user_id") WITH CHECK ((select auth.uid()) = "locker"."documents"."user_id");