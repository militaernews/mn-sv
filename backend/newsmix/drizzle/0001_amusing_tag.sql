CREATE TABLE "accounts" (
	"account_id" bigint PRIMARY KEY NOT NULL,
	"api_id" bigint NOT NULL,
	"api_hash" text NOT NULL,
	"user_id" bigint NOT NULL,
	"name" text NOT NULL,
	"phone_number" text NOT NULL,
	"description" text
);
--> statement-breakpoint
CREATE TABLE "bloats" (
	"channel_id" bigint NOT NULL,
	"pattern" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bloats_channel_id_pattern_pk" PRIMARY KEY("channel_id","pattern")
);
--> statement-breakpoint
CREATE TABLE "destinations" (
	"channel_id" bigint PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"group_id" bigint,
	"footer" text
);
--> statement-breakpoint
CREATE TABLE "files" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"file_name" text NOT NULL,
	"content_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"uploaded_by" text NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "files_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "pending_creations" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"channel_id" bigint,
	"channel_name" text NOT NULL,
	"username" text NOT NULL,
	"bias" text NOT NULL,
	"invite" text,
	"avatar" text,
	"bloats" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone,
	"reviewed_by" text
);
--> statement-breakpoint
CREATE TABLE "pending_edits" (
	"id" serial PRIMARY KEY NOT NULL,
	"channel_id" bigint,
	"user_id" text NOT NULL,
	"channel_name" text,
	"username" text,
	"bias" text,
	"invite" text,
	"avatar" text,
	"bloats" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone,
	"reviewed_by" text
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sources" (
	"channel_id" bigint PRIMARY KEY NOT NULL,
	"channel_name" text NOT NULL,
	"bias" text,
	"language" text,
	"display_name" text,
	"username" text,
	"invite" text,
	"api_id" bigint,
	"description" text,
	"rating" integer,
	"destination" bigint,
	"detail_id" integer,
	"is_active" boolean DEFAULT false,
	"is_spread" boolean DEFAULT true NOT NULL,
	"avatar" text
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text,
	"telegram_id" bigint,
	"username" text,
	"picture" text,
	"is_admin" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_telegram_id_unique" UNIQUE("telegram_id")
);
--> statement-breakpoint
ALTER TABLE "bloats" ADD CONSTRAINT "bloats_channel_id_sources_channel_id_fk" FOREIGN KEY ("channel_id") REFERENCES "public"."sources"("channel_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "files" ADD CONSTRAINT "files_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pending_creations" ADD CONSTRAINT "pending_creations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pending_creations" ADD CONSTRAINT "pending_creations_avatar_files_id_fk" FOREIGN KEY ("avatar") REFERENCES "public"."files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pending_creations" ADD CONSTRAINT "pending_creations_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pending_edits" ADD CONSTRAINT "pending_edits_channel_id_sources_channel_id_fk" FOREIGN KEY ("channel_id") REFERENCES "public"."sources"("channel_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pending_edits" ADD CONSTRAINT "pending_edits_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pending_edits" ADD CONSTRAINT "pending_edits_avatar_files_id_fk" FOREIGN KEY ("avatar") REFERENCES "public"."files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pending_edits" ADD CONSTRAINT "pending_edits_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sources" ADD CONSTRAINT "sources_api_id_accounts_account_id_fk" FOREIGN KEY ("api_id") REFERENCES "public"."accounts"("account_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sources" ADD CONSTRAINT "sources_destination_destinations_channel_id_fk" FOREIGN KEY ("destination") REFERENCES "public"."destinations"("channel_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sources" ADD CONSTRAINT "sources_avatar_files_id_fk" FOREIGN KEY ("avatar") REFERENCES "public"."files"("id") ON DELETE set null ON UPDATE no action;