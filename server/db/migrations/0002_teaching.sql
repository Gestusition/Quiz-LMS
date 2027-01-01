CREATE TYPE "public"."presence_status" AS ENUM('present', 'late', 'excused', 'absent');--> statement-breakpoint
CREATE TABLE "presence" (
	"session_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"status" "presence_status" NOT NULL,
	"by_self" boolean DEFAULT false NOT NULL,
	"marked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "presence_session_id_user_id_pk" PRIMARY KEY("session_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "sessions_held" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "sessions_held_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"course_id" integer NOT NULL,
	"held_on" date NOT NULL,
	"topic" text DEFAULT '' NOT NULL,
	"code" text,
	"code_until" timestamp with time zone,
	"created_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "credits" smallint DEFAULT 3 NOT NULL;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "capacity" smallint;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "letters" jsonb;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "title" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "presence" ADD CONSTRAINT "presence_session_id_sessions_held_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions_held"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presence" ADD CONSTRAINT "presence_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions_held" ADD CONSTRAINT "sessions_held_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions_held" ADD CONSTRAINT "sessions_held_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "presence_user" ON "presence" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sessions_held_course" ON "sessions_held" USING btree ("course_id","held_on");--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_credits" CHECK ("courses"."credits" between 0 and 60);--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_capacity" CHECK ("courses"."capacity" > 0);