/**
 * Shared domain types for the teacher-facing app.
 *
 * These types are the contract between the data stores (`db.ts` / `db-local.ts`),
 * server actions, and React server components. They intentionally contain only
 * serializable values (strings, numbers, arrays, plain objects) so they can cross
 * the server/client boundary without extra mapping.
 */

/**
 * Broad classification used to color and group a behavior.
 *
 * - `positive` — praise or a desirable classroom behavior.
 * - `concern`  — behavior the teacher wants to track or follow up on.
 * - `neutral`  — context-dependent entries such as the system "Other" option.
 */
export type BehaviorTone = "positive" | "concern" | "neutral";

/**
 * A teacher-owned classroom.
 *
 * Classes are soft-deleted with `archivedAt`; archived classes disappear from
 * the active switcher but keep their scores until restored or permanently
 * deleted. `color` is a hex string used for avatars and class dots.
 */
export type Classroom = {
  id: string;
  teacherId: string;
  /** Display period, usually normalized to `Period 8` when the input was `8`. */
  period: string;
  name: string;
  room: string;
  color: string;
  /** ISO timestamp when archived, or `null` while the class is active. */
  archivedAt: string | null;
};

/**
 * A student record owned by one teacher.
 *
 * `externalId` is the human-readable school/student ID and is unique per
 * teacher. `qrToken` is an opaque, URL-safe token printed on QR cards; it never
 * contains the student ID or other personal data.
 */
export type Student = {
  id: string;
  firstName: string;
  lastName: string;
  externalId: string;
  qrToken: string;
  color: string;
};

/**
 * A roster row enriched with behavior counts for the selected date window.
 *
 * `entries`, `positive`, and `concern` cover the inclusive range currently
 * selected on the Roster page. `lastAt` intentionally ignores the range so the
 * UI can always show when the student was last logged.
 */
export type RosterStudent = Student & {
  /** Entries inside the selected date range. */
  entries: number;
  positive: number;
  concern: number;
  /** Most recent entry of all time, shown even outside the selected range. */
  lastAt: string | null;
};

/**
 * A behavior option in a teacher's vocabulary.
 *
 * Behaviors are seeded per teacher and can be active or inactive. `system`
 * marks the built-in "Other" option, while `requiresNote` forces the teacher to
 * add context before saving an entry.
 */
export type Behavior = {
  id: string;
  label: string;
  tone: BehaviorTone;
  icon: string;
  system: boolean;
  requiresNote: boolean;
};

/**
 * Denormalized copy of a behavior stored inside an incident.
 *
 * The label, tone, and icon are snapshotted at save time so editing or removing
 * a behavior later never rewrites historical entries.
 */
export type IncidentBehavior = {
  id: string;
  label: string;
  tone: BehaviorTone;
  icon: string;
};

/**
 * One saved behavior entry for a student in a class.
 *
 * `occurredAt` is an ISO timestamp and `severity` is only populated when the
 * teacher enabled severity in settings. `source` records how the entry was
 * created (currently `form`).
 */
export type Incident = {
  id: string;
  studentId: string;
  classId: string;
  occurredAt: string;
  note: string;
  severity: string | null;
  source: string;
  behaviors: IncidentBehavior[];
};

/** Inclusive local-time window used by reports and roster counts. */
export type DateWindow = {
  from: Date;
  to: Date;
};

/** A student's contribution to a single behavior row in a report. */
export type ReportBehaviorStudent = {
  id: string;
  name: string;
  count: number;
};

/**
 * Aggregated behavior totals for a report.
 *
 * `students` breaks the total down by student so the UI can expand a behavior
 * row into names and counts.
 */
export type ReportBehaviorRow = {
  label: string;
  tone: BehaviorTone;
  count: number;
  students: ReportBehaviorStudent[];
};

/** A student row in a report with the number of entries in the range. */
export type ReportStudentRow = Student & { count: number };

/**
 * A single dated entry in a report, kept for copy/paste summaries.
 *
 * Unlike `ReportBehaviorRow`, this preserves the student, note, and behavior
 * labels together so the UI can build gradebook-ready text without another
 * query. Behavior labels are snapshots from save time.
 */
export type ReportLogEntry = {
  id: string;
  student: Student;
  occurredAt: string;
  note: string;
  behaviors: IncidentBehavior[];
};

/**
 * Everything the Reports page needs for one class and date window.
 *
 * `positiveShare` is the percentage of behavior instances (not entries) with a
 * positive tone, rounded to a whole number. `log` is ordered oldest first so
 * copied lists read chronologically.
 */
export type ReportData = {
  entries: number;
  students: number;
  positiveShare: number;
  behaviors: ReportBehaviorRow[];
  studentRows: ReportStudentRow[];
  log: ReportLogEntry[];
};

/**
 * Aggregated data for the Home dashboard of the selected class.
 *
 * "Today" means the current local day. `latest` is the five most recent entries
 * of all time, while `recentStudents` only includes students logged today.
 */
export type DashboardData = {
  classroom: Classroom;
  rosterCount: number;
  todayEntries: number;
  todayStudents: number;
  positiveShare: number;
  recentStudents: Array<{ id: string; name: string; initials: string; color: string; count: number }>;
  latest: Array<Incident & { student: Student }>;
};

/**
 * The signed-in teacher's profile and currently selected class.
 *
 * The teacher record is keyed by normalized email and is created lazily on the
 * first authenticated request (`ensureTeacher`).
 */
export type Teacher = {
  id: string;
  email: string;
  name: string;
  selectedClassId: string | null;
};
