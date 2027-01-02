CREATE TYPE "public"."course_tone" AS ENUM('blue', 'ink', 'own');--> statement-breakpoint
ALTER TYPE "public"."course_art" ADD VALUE 'sphere';--> statement-breakpoint
ALTER TYPE "public"."course_art" ADD VALUE 'waves';--> statement-breakpoint
ALTER TYPE "public"."course_art" ADD VALUE 'helix';--> statement-breakpoint
ALTER TYPE "public"."course_art" ADD VALUE 'attractor';--> statement-breakpoint
ALTER TYPE "public"."course_art" ADD VALUE 'galaxy';--> statement-breakpoint
ALTER TYPE "public"."course_art" ADD VALUE 'knot';--> statement-breakpoint
ALTER TYPE "public"."course_art" ADD VALUE 'field';--> statement-breakpoint
ALTER TYPE "public"."course_art" ADD VALUE 'ridges';--> statement-breakpoint
ALTER TYPE "public"."course_art" ADD VALUE 'strings';--> statement-breakpoint
ALTER TYPE "public"."course_art" ADD VALUE 'flow';--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "tone" "course_tone" DEFAULT 'blue' NOT NULL;