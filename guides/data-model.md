---
title: Data model
group: Guides
category: Guides
---

# Data model

The domain contract is defined once in `web/src/lib/types.ts` and shared by both data stores. Mongo documents add storage-only fields; the public API exposes only serializable values.

## Entity relationships

```
teachers  _id = normalized email
│   selectedClassId ──────────┐
│                             │
├──classes  teacherId          │
│   │   archivedAt            │
│   │                         │
│   └──students  teacherId      │
│       │   classIds[] ───────┘  embedded membership
│       │   externalIdLower      unique per teacher
│       │   qrToken              globally unique
│       │
│       └──incidents  teacherId, classId, studentId
│           │   occurredAt
│           └── behaviors[]      snapshot: id, label, tone, icon
│
├──behaviors  teacherId, sortOrder, active
└──settings   _id = teacherId
```

## Domain types

| Type | Purpose | Key fields |
| --- | --- | --- |
| `Teacher` | Signed-in account and selected class. | `id` (email), `email`, `name`, `selectedClassId` |
| `Classroom` | Teacher-owned class. | `id`, `period`, `name`, `room`, `color`, `archivedAt` |
| `Student` | Roster identity. | `id`, names, `externalId`, `qrToken`, `color` |
| `RosterStudent` | Student plus dated counts. | `entries`, `positive`, `concern`, `lastAt` |
| `Behavior` | Teacher vocabulary item. | `label`, `tone`, `icon`, `system`, `requiresNote` |
| `Incident` | One saved entry. | `studentId`, `classId`, `occurredAt`, `note`, `severity`, `behaviors[]` |
| `DateWindow` | Inclusive local-time range. | `from`, `to` |
| `ReportData` | One class report. | `entries`, `students`, `positiveShare`, `behaviors[]`, `studentRows[]`, `log[]` |

## MongoDB collections

### teachers

- `_id` — normalized lower-case email. This makes first sign-in idempotent and unique.
- `email`, `name`, `selectedClassId`, `createdAt`.
- Created lazily by `ensureTeacher()` on the first authenticated request.

### classes

- `_id`, `teacherId`, `period`, `name`, `room`, `color`, `createdAt`.
- `archivedAt` is `null` for active classes and a date for archived ones.

### students

- `_id`, `teacherId`, names, `externalId`, `externalIdLower`, `qrToken`, `color`, `classIds[]`, `createdAt`.
- Class membership is embedded; a student can belong to multiple classes owned by the same teacher.
- `qrToken` is an opaque UUID without hyphens; it never contains PII.

### behaviors

- `_id`, `teacherId`, `label`, `tone`, `icon`, `active`, `system`, `requiresNote`, `sortOrder`.
- Ten defaults are seeded per teacher; `Other` is the system option.
- Only active behaviors are returned to the entry form.

### incidents

- `_id`, `teacherId`, `studentId`, `classId`, `occurredAt`, `note`, `severity`, `source`, `createdAt`.
- `behaviors[]` stores a snapshot of each selected behavior: ID, label, tone, and icon.
- `occurredAt` can differ from `createdAt` when an entry is backdated through the store API.

### settings

- `_id` equals the teacher ID.
- `showSeverity`, `requireOtherNote`, `haptics`, `warnDuplicates`.
- Defaults: severity hidden, Other note required, haptics on, duplicate warnings on.

## Indexes

| Collection | Index | Reason |
| --- | --- | --- |
| `teachers` | `{ email: 1 }` unique | Idempotent teacher creation by email. |
| `classes` | `{ teacherId: 1, createdAt: 1 }` | Stable class list order. |
| `students` | `{ teacherId: 1, externalIdLower: 1 }` unique | Student IDs unique per teacher, case-insensitive. |
| `students` | `{ qrToken: 1 }` unique | Global scan lookup by opaque token. |
| `students` | `{ teacherId: 1, classIds: 1 }` | Roster queries by class. |
| `behaviors` | `{ teacherId: 1, sortOrder: 1 }` | Ordered vocabulary. |
| `incidents` | `{ teacherId: 1, classId: 1, occurredAt: -1 }` | Class reports and latest entries. |
| `incidents` | `{ teacherId: 1, studentId: 1, occurredAt: -1 }` | Student history. |

Index creation is idempotent and runs on the first connection for each server process. A unique-index violation is caught and translated into a friendly conflict or a re-read after an insert race.

## Invariants

- A teacher document is keyed by normalized email; one account per email.
- Every class, student, behavior, incident, and settings document carries a `teacherId` filter at query time.
- A student's `externalIdLower` is unique among that teacher's students.
- A student's `qrToken` is unique across all students.
- Class membership is stored in `classIds` and never inferred from incidents.
- An incident stores behavior display fields at save time; vocabulary edits do not rewrite history.
- Archiving a class never deletes its students or incidents.
- Deleting a class removes membership and class incidents, and deletes students who would otherwise be orphaned.

## Dates and counting

Date windows are inclusive and use local server time. Reports resolve presets into `from` (start of day) and `to` (end of day, 23:59:59.999). Roster defaults to the trailing 30 days; reports default to 7 days when no range is supplied.

**Entries vs. behavior instances**

`entries` counts saved incidents. `positive`, `concern`, and `positiveShare` count individual behaviors inside those incidents. One entry with two concerns adds two to the concern total.

## Report aggregation

`getReport()` performs the same logical work in both stores: a summary, a behavior-by-student breakdown, per-student entry counts, a chronological entry log, and the positive share.

| Output | Shape | Used by |
| --- | --- | --- |
| `entries`, `students` | Numbers | Summary tiles |
| `positiveShare` | Whole percentage | Summary tile |
| `behaviors[]` | Label, tone, count, student breakdown | Expandable behavior list |
| `studentRows[]` | Student plus entry count | Student list |
| `log[]` | `ReportLogEntry`: student, time, note, behaviors | Gradebook text builder |

The report log is ordered oldest first and only includes students that still exist for the teacher. `buildGradebookGroups()` filters out positive behaviors and turns each remaining behavior into a dated line.

## Development JSON store

`web/.data/dev-db.json` mirrors the collections as arrays under a versioned root object:

```
{
  "version": 1,
  "teachers": [],
  "classes": [],
  "students": [],
  "behaviors": [],
  "incidents": [],
  "settings": []
}
```

- The file is loaded once and cached in memory; reads and writes are serialized with a promise lock.
- `normalizeData()` repairs older files by adding missing arrays, `createdAt`, `archivedAt`, `externalIdLower`, and `classIds`.
- Every mutation rewrites the whole file. That is fine for local development and intentionally not used in production.
- Settings are written last during seeding and act as the completion marker.

## Deletion rules

| Action | Data effects |
| --- | --- |
| Remove student from class | Removes the class ID from membership. If no classes remain, deletes the student and all of their incidents. |
| Delete class | Deletes class, pulls membership, deletes class incidents. Students with no remaining class are deleted along with their incidents. |
| Archive class | Sets `archivedAt` only. Nothing else changes. |
| Restore class | Clears `archivedAt`. Membership and incidents were preserved. |
| Delete database | `npm run db:reset -- --yes` drops the configured Mongo database. The next sign-in reseeds defaults. |
