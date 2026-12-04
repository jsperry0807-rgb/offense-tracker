---
title: Routes & flows
group: Guides
category: Guides
---

# Routes & flows

The app is organized around one teacher and one selected class. Everything below assumes a signed-in teacher unless the route is explicitly public.

## Route map

| Route | Screen | Data access |
| --- | --- | --- |
| `/` | Redirects to `/home` or `/login`. | Session only |
| `/login` | Microsoft sign-in plus the dev-only local account panel. | Auth config |
| `/home` | Selected-class dashboard, today's stats, recent students, latest entries. | Classes, dashboard |
| `/scan` | Camera scanner, manual code entry, roster search fallback. | Roster, scan resolution |
| `/roster` | Searchable roster with dated positive/concern counts and print/edit actions. | Roster, counts |
| `/roster/add` | Paste-a-roster importer with live validation. | Classes, bulk add |
| `/roster/print` | Printable sheet of class QR cards. | Roster, QR rendering |
| `/student/[id]` | Student profile, behavior form, and recent history. | Student, class, behaviors, settings, history |
| `/student/[id]/edit` | Rename a student, change their ID, or remove them from the class. | Student, class |
| `/student/[id]/print` | Single-student QR card. | Student, class, QR |
| `/classes/new` | Create a class. | Classes |
| `/classes/[id]/edit` | Edit, archive, or permanently delete a class. | Class |
| `/reports` | Dated class report, behavior breakdowns, student counts, gradebook copy. | Report aggregation, classes |
| `/settings` | Account, active and archived classes, usage totals, sign out. | Classes, archived, stats |
| `/s/[token]` | QR short link; redirects to login or the student profile. | Scan resolution |
| `/api/auth/[...nextauth]` | Auth.js handlers. | Session |
| `/api/health` | Platform healthcheck; pings MongoDB. | Database |

## Login

The login page is public. It checks for an existing session first and redirects signed-in teachers to `?next=` when that value is a safe same-origin path, otherwise to `/home`.

- **Microsoft Entra ID** is shown when the client ID, secret, and issuer are configured.
- **Development account** is shown only under `npm run dev`. It auto-submits a stored test identity.
- If Microsoft auth is not configured and dev auth is unavailable, the page lists the missing environment variables instead of showing a broken button.
- `?error=AccessDenied` gives a tenant-specific message; other errors use a generic configuration message.

## Dashboard

`/home` focuses on the selected class. It shows the class switcher, a large scan call-to-action, and three tiles: today's entries, distinct students logged today, and positive share. Positive share counts behavior instances, not entries.

**Latest** **Five most recent entries** Any date, newest first. Each row links to the student profile. **Recent** **Students logged today** Up to five students with today's count, ordered by most recent entry.

A saved entry redirects to `/home?saved=1`, which renders a confirmation banner. If the teacher has no classes, the page shows an onboarding empty state with a link to create the first class.

## Scan and lookup

The scan screen combines three lookup paths: camera, manual code, and roster search. All three resolve only within the signed-in teacher's students.

1. **Camera**

    ZXing is loaded on demand and reads QR codes from the rear camera. Decodes are throttled so the same card does not resolve repeatedly.

2. **Manual code**

    Accepts a QR token, a student ID, or any supported URL form. Useful when camera permission is blocked.

3. **Roster search**

    Filters the selected class by name or student ID for a direct link to the profile.

### Accepted code formats

| Input | Example | Resolution |
| --- | --- | --- |
| Short link | `https://host/s/<token>` | Path token |
| Code query | `https://host/scan?code=<token>` | `code` parameter |
| Legacy scheme | `ot://student/<token>` | Path token |
| Raw token or ID | `<token>` / `100100001` | Token or student ID |

**Cross-class resolution**

If the student belongs to a different active class, resolving the code switches the teacher's selected class before opening the profile. Archived classes are ignored.

## Student profile and entry form

The profile loads the student, their class, the teacher's behavior vocabulary, form settings, and the ten most recent entries for that class. The header links to print and edit views.

### Behavior selection

- Behaviors are grouped into **Positive** and **Concern**; the system **Other** option appears separately when seeded.
- Multiple behaviors can be selected for one entry.
- A behavior with `requiresNote`, or the system Other option when `requireOtherNote` is on, requires a non-empty note.
- Severity is optional and only shown when the teacher setting enables it. Only `low`, `medium`, and `high` are accepted.

### Validation and saving

| Check | Failure behavior |
| --- | --- |
| Session and teacher record | Inline “session expired” message. |
| Student enrolled in the class | Inline “not in this class” message. |
| At least one behavior selected | Inline prompt; submit disabled client-side. |
| Selected behaviors still active | Inline “no longer available” message. |
| Required note present | Inline context-required message; submit disabled until filled. |
| Write succeeds | Redirect to Home with a saved banner. |

The history list is intentionally short: ten entries, newest first. Each entry shows relative day/time, behavior chips, and the note when present.

## Roster

The roster is class-scoped and searchable by name or student ID. It supports two date ranges at once: the selected window controls counts, while `lastAt` always shows the most recent entry of all time.

- **Mobile** renders cards with avatar, ID, last entry, positive/concern counts, and print/edit shortcuts.
- **Desktop** renders a table with the same actions.
- The search query is preserved when the date range changes.
- Counts are behavior instances, so one entry with two concerns contributes two to the concern total.

## Bulk roster import

`/roster/add` accepts one student per line and validates locally before submitting. The server re-parses and re-validates the same text.

```
Maya Rodriguez, 100100001
Ethan Chen, 100100002
Jordan, Lee, 900000001
```

| Column shape | Interpretation |
| --- | --- |
| `Name, ID` | First token is first name; the rest is last name. |
| `First, Last, ID` | First, one or more last-name tokens, then ID. |
| Tab-separated | Same rules as commas. |
| `# comment` | Ignored. |
| Header row | Ignored when it contains name/last/first and ID. |

### Import outcomes

- **Added** — a new student record was created and enrolled.
- **Joined** — the student ID already existed for this teacher; the class was added to their membership.
- **Skipped** — the row was invalid or the student was already enrolled in this class.

Student IDs are unique per teacher, case-insensitively. Names may be up to 30 characters in the bulk parser, and IDs must be 2–32 characters using letters, digits, dots, underscores, or hyphens.

## Reports and gradebook copy

Reports run for one class and an inclusive local-time window. The range comes from the URL: `today`, `7d`, `30d`, `month`, or `custom` with `from`/`to` values.

- **Summary tiles** — entries, distinct students, positive share.
- **Behaviors** — expandable rows showing each student and count.
- **Students** — rows ordered by entry count, then name.
- **Copy for gradebook** — positive behaviors are excluded; concern and neutral lines are grouped by student and formatted for paste.

### Gradebook format

```
Maya Rodriguez
9/4: Off-task: Refused to start the warm-up
9/4: Phone use
9/5: Tardy: Arrived 12 minutes late

Ethan Chen
9/4: Disruption
```

Each behavior in an incident becomes its own line. Notes collapse to a single line, students sort by last name, and lines sort chronologically. Copy buttons exist per student and for the whole class.

## Classes and settings

Settings lists the teacher's active classes, archived classes, and simple totals. A class can be created, edited, archived, restored, or permanently deleted.

| Action | Effect |
| --- | --- |
| Create | Creates a class, assigns the next palette color, and selects it. |
| Edit | Changes name, period, and room; roster and reports follow automatically. |
| Archive | Sets `archivedAt`; roster and entries stay intact and can be restored. |
| Restore | Clears `archivedAt` so the class returns to the active switcher. |
| Delete | Permanently removes the class, membership, class incidents, and students left without a class. |

Deleting a class is destructive and is always guarded by a confirmation prompt. If the deleted class was selected, the teacher's selection moves to the first remaining active class or clears.

## QR cards

Printed cards encode an absolute link to `/s/<token>`, not a custom scheme. Any phone camera can open it; after sign-in the app resolves the token and redirects to the student profile. The token is opaque and tied to one teacher's student, and it is not displayed in normal student views.

- **Class sheet** — `/roster/print` renders all students in a print-friendly grid.
- **Single card** — `/student/[id]/print` renders one card with a print button.
- **Origin selection** — `APP_URL`, then `NEXT_PUBLIC_APP_URL`, `AUTH_URL`, `NEXTAUTH_URL`, then the request host.
- **Fallback** — if no origin can be resolved, the QR uses the legacy `ot://student/<token>` scheme.

## URL state and navigation

Date ranges and roster search live in the URL so pages remain shareable and back/forward navigation works. Class selection is stored on the teacher record, not in the URL. The sidebar on desktop and the bottom bar on mobile share the same routes: Home, Reports, Scan, Roster, and Settings, with Scan emphasized.
