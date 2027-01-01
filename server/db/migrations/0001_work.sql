CREATE TYPE "public"."question_level" AS ENUM('easy', 'medium', 'hard');--> statement-breakpoint
CREATE TYPE "public"."results_when" AS ENUM('at_once', 'after_close', 'by_hand');--> statement-breakpoint
CREATE TYPE "public"."work_kind" AS ENUM('quiz', 'worksheet', 'reading');--> statement-breakpoint
CREATE TABLE "attempt_items" (
	"attempt_id" integer NOT NULL,
	"position" smallint NOT NULL,
	"question_id" integer NOT NULL,
	"points" numeric(8, 2) NOT NULL,
	"penalty" numeric(3, 2) DEFAULT 0 NOT NULL,
	"prompt" text NOT NULL,
	"figure" jsonb,
	"content" jsonb NOT NULL,
	"shown_order" jsonb,
	"hint" text NOT NULL,
	"explanation" text NOT NULL,
	"answer" jsonb,
	"flagged" boolean DEFAULT false NOT NULL,
	"saved_at" timestamp with time zone,
	"given" numeric(8, 2),
	"comment" text DEFAULT '' NOT NULL,
	"rubric" jsonb,
	"graded_by" integer,
	"graded_at" timestamp with time zone,
	CONSTRAINT "attempt_items_attempt_id_position_pk" PRIMARY KEY("attempt_id","position")
);
--> statement-breakpoint
CREATE TABLE "attempts" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "attempts_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"work_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"number" smallint NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp with time zone,
	"submitted_at" timestamp with time zone,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"score" numeric(8, 2),
	"max_score" numeric(8, 2) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "extra_time" (
	"work_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"minutes" smallint NOT NULL,
	CONSTRAINT "extra_time_work_id_user_id_pk" PRIMARY KEY("work_id","user_id"),
	CONSTRAINT "extra_time_minutes" CHECK ("extra_time"."minutes" between 1 and 1440)
);
--> statement-breakpoint
CREATE TABLE "grade_groups" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "grade_groups_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"course_id" integer NOT NULL,
	"name" text NOT NULL,
	"weight" numeric(8, 2) NOT NULL,
	CONSTRAINT "grade_groups_weight" CHECK ("grade_groups"."weight" between 0 and 100)
);
--> statement-breakpoint
CREATE TABLE "questions" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "questions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"course_id" integer NOT NULL,
	"topic" text DEFAULT '' NOT NULL,
	"prompt" text NOT NULL,
	"figure" jsonb,
	"content" jsonb NOT NULL,
	"hint" text DEFAULT '' NOT NULL,
	"explanation" text DEFAULT '' NOT NULL,
	"level" "question_level" DEFAULT 'medium' NOT NULL,
	"points" numeric(8, 2) DEFAULT 1 NOT NULL,
	"created_by" integer,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "questions_points" CHECK ("questions"."points" > 0)
);
--> statement-breakpoint
CREATE TABLE "quiz_questions" (
	"work_id" integer NOT NULL,
	"question_id" integer NOT NULL,
	"position" smallint NOT NULL,
	"points" numeric(8, 2) NOT NULL,
	CONSTRAINT "quiz_questions_work_id_question_id_pk" PRIMARY KEY("work_id","question_id"),
	CONSTRAINT "quiz_questions_points" CHECK ("quiz_questions"."points" > 0)
);
--> statement-breakpoint
CREATE TABLE "quizzes" (
	"work_id" integer PRIMARY KEY NOT NULL,
	"minutes" smallint,
	"tries" smallint DEFAULT 1,
	"mix_questions" boolean DEFAULT true NOT NULL,
	"mix_options" boolean DEFAULT true NOT NULL,
	"penalty" numeric(3, 2) DEFAULT 0 NOT NULL,
	"results" "results_when" DEFAULT 'after_close' NOT NULL,
	"released_at" timestamp with time zone,
	"show_key" boolean DEFAULT true NOT NULL,
	"allowed" text DEFAULT '' NOT NULL,
	"seb_key" text,
	CONSTRAINT "quizzes_minutes" CHECK ("quizzes"."minutes" between 1 and 1440),
	CONSTRAINT "quizzes_tries" CHECK ("quizzes"."tries" between 1 and 50),
	CONSTRAINT "quizzes_penalty" CHECK ("quizzes"."penalty" between 0 and 1)
);
--> statement-breakpoint
CREATE TABLE "readings_done" (
	"work_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"done_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "readings_done_work_id_user_id_pk" PRIMARY KEY("work_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "submission_files" (
	"submission_id" integer NOT NULL,
	"file_id" integer NOT NULL,
	CONSTRAINT "submission_files_submission_id_file_id_pk" PRIMARY KEY("submission_id","file_id")
);
--> statement-breakpoint
CREATE TABLE "submissions" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "submissions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"work_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"text" text DEFAULT '' NOT NULL,
	"submitted_at" timestamp with time zone,
	"days_late" smallint DEFAULT 0 NOT NULL,
	"given" numeric(8, 2),
	"comment" text DEFAULT '' NOT NULL,
	"graded_by" integer,
	"graded_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "work" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "work_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"course_id" integer NOT NULL,
	"week_id" integer,
	"grade_group_id" integer,
	"kind" "work_kind" NOT NULL,
	"title" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"published_at" timestamp with time zone,
	"opens_at" timestamp with time zone,
	"closes_at" timestamp with time zone,
	"points" numeric(8, 2) DEFAULT 0 NOT NULL,
	"created_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "work_times" CHECK ("work"."closes_at" > "work"."opens_at")
);
--> statement-breakpoint
CREATE TABLE "worksheets" (
	"work_id" integer PRIMARY KEY NOT NULL,
	"late_penalty" numeric(8, 2),
	"helpful" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attempt_items" ADD CONSTRAINT "attempt_items_attempt_id_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."attempts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attempt_items" ADD CONSTRAINT "attempt_items_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attempt_items" ADD CONSTRAINT "attempt_items_graded_by_users_id_fk" FOREIGN KEY ("graded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_work_id_quizzes_work_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."quizzes"("work_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extra_time" ADD CONSTRAINT "extra_time_work_id_quizzes_work_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."quizzes"("work_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extra_time" ADD CONSTRAINT "extra_time_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grade_groups" ADD CONSTRAINT "grade_groups_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quiz_questions" ADD CONSTRAINT "quiz_questions_work_id_quizzes_work_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."quizzes"("work_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quiz_questions" ADD CONSTRAINT "quiz_questions_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_work_id_work_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."work"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "readings_done" ADD CONSTRAINT "readings_done_work_id_work_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."work"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "readings_done" ADD CONSTRAINT "readings_done_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submission_files" ADD CONSTRAINT "submission_files_submission_id_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submission_files" ADD CONSTRAINT "submission_files_file_id_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."files"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_work_id_worksheets_work_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."worksheets"("work_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_graded_by_users_id_fk" FOREIGN KEY ("graded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work" ADD CONSTRAINT "work_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work" ADD CONSTRAINT "work_week_id_weeks_id_fk" FOREIGN KEY ("week_id") REFERENCES "public"."weeks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work" ADD CONSTRAINT "work_grade_group_id_grade_groups_id_fk" FOREIGN KEY ("grade_group_id") REFERENCES "public"."grade_groups"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work" ADD CONSTRAINT "work_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "worksheets" ADD CONSTRAINT "worksheets_work_id_work_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."work"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attempt_items_question" ON "attempt_items" USING btree ("question_id");--> statement-breakpoint
CREATE UNIQUE INDEX "attempts_number" ON "attempts" USING btree ("work_id","user_id","number");--> statement-breakpoint
CREATE UNIQUE INDEX "attempts_one_open" ON "attempts" USING btree ("work_id","user_id") WHERE "attempts"."submitted_at" is null;--> statement-breakpoint
CREATE INDEX "attempts_user" ON "attempts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "attempts_ends" ON "attempts" USING btree ("ends_at") WHERE "attempts"."submitted_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "grade_groups_name" ON "grade_groups" USING btree ("course_id",lower("name"));--> statement-breakpoint
CREATE INDEX "questions_course" ON "questions" USING btree ("course_id","topic");--> statement-breakpoint
CREATE INDEX "quiz_questions_question" ON "quiz_questions" USING btree ("question_id");--> statement-breakpoint
CREATE INDEX "submission_files_file" ON "submission_files" USING btree ("file_id");--> statement-breakpoint
CREATE UNIQUE INDEX "submissions_person" ON "submissions" USING btree ("work_id","user_id");--> statement-breakpoint
CREATE INDEX "submissions_user" ON "submissions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "work_course" ON "work" USING btree ("course_id","closes_at");--> statement-breakpoint
CREATE INDEX "work_week" ON "work" USING btree ("week_id");