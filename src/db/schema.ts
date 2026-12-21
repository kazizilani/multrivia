import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const rooms = pgTable("rooms", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(), // [org-teach-sub-code]
  status: text("status").notNull().default("draft"), // draft | lobby | live | paused | closed
  monitorPasscodeHash: text("monitor_passcode_hash").notNull(),
  magicLinkTrail: boolean("magic_link_trail").notNull().default(false),
  strictRoster: boolean("strict_roster").notNull().default(false),
  revealMode: text("reveal_mode").notNull().default("end_of_session"),
  multiGrading: text("multi_grading").notNull().default("partial"), // partial | strict
  tabLeaveGraceSec: integer("tab_leave_grace_sec").notNull().default(4),
  maxPoints: integer("max_points").notNull().default(10),
  scheduledStartAt: timestamp("scheduled_start_at", { withTimezone: true }),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const rosterEntries = pgTable(
  "roster_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    studentIdNormalized: text("student_id_normalized").notNull(),
    contactEmail: text("contact_email"),
    recoveryTokenHash: text("recovery_token_hash"),
  },
  (t) => [uniqueIndex("roster_room_student_idx").on(t.roomId, t.studentIdNormalized)]
);

export const questions = pgTable("questions", {
  id: uuid("id").defaultRandom().primaryKey(),
  roomId: uuid("room_id")
    .notNull()
    .references(() => rooms.id, { onDelete: "cascade" }),
  orderIndex: integer("order_index").notNull(),
  kind: text("kind").notNull(), // true_false | single | multi
  topic: text("topic").notNull(),
  stem: text("stem").notNull(),
  stemHash: text("stem_hash").notNull(),
  options: jsonb("options").$type<{ id: string; label: string }[]>().notNull(),
  correctOptionIds: jsonb("correct_option_ids").$type<string[]>().notNull(),
  durationSec: integer("duration_sec").notNull().default(30),
  points: text("points").notNull(), // exact decimal string from maxPoints / count
});

export const attempts = pgTable(
  "attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    studentIdNormalized: text("student_id_normalized").notNull(),
    leaseTokenHash: text("lease_token_hash").notNull(),
    leaseEpoch: integer("lease_epoch").notNull().default(1),
    optionPermutationSeed: text("option_permutation_seed").notNull(),
    joinedLate: boolean("joined_late").notNull().default(false),
    conflictCount: integer("conflict_count").notNull().default(0),
    forfeitedCount: integer("forfeited_count").notNull().default(0),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("attempts_room_student_idx").on(t.roomId, t.studentIdNormalized)]
);

export const answers = pgTable(
  "answers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => attempts.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    status: text("status").notNull(), // answered | passed | forfeited | missed_late | timed_out
    selectedOptionIds: jsonb("selected_option_ids").$type<string[]>().notNull().default([]),
    responseMs: integer("response_ms"),
    earnedPoints: text("earned_points").notNull().default("0"),
    lockedAt: timestamp("locked_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("answers_attempt_question_idx").on(t.attemptId, t.questionId)]
);

export const roomAuditEvents = pgTable("room_audit_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  roomId: uuid("room_id")
    .notNull()
    .references(() => rooms.id, { onDelete: "cascade" }),
  eventType: text("event_type").notNull(), // lease_conflict | lease_released | magic_link_issued | tab_forfeit | room_closed
  studentIdNormalized: text("student_id_normalized"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});