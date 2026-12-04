---
title: Server actions
group: Guides
category: Guides
---

# Server actions

Actions are the only write path from forms. Every action re-authenticates through `getCurrentTeacher()`, validates ownership and input, mutates through `@/lib/store`, revalidates affected routes, and then redirects or returns an inline error state.

**Two action files**

App actions live in `web/src/app/actions.ts`; authentication actions live in `web/src/app/login/actions.ts`. Both are marked `"use server"` and are safe to import from client components.

## Action contract

1. **Resolve the teacher**

    No session means an unauthorized error or an inline “session expired” state.

2. **Read and trim form fields**

    IDs and text are read from `FormData`; missing required values return a message or redirect with an error flag.

3. **Validate domain rules**

    Ownership, enrollment, duplicate IDs, required notes, and allowed severity values are checked server-side.

4. **Mutate through the store**

    The action never touches Mongo or the JSON file directly.

5. **Revalidate**

    Related routes are invalidated so the next render sees fresh data.

6. **Redirect or return state**

    Success usually redirects; `useActionState` forms return typed state instead.

## Class actions

| Action | Inputs | Validation | Result |
| --- | --- | --- | --- |
| `createClassAction` | `name`, `period`, `room` | Name and period required. | Creates and selects the class; redirects to `/roster`. Errors redirect to `/classes/new?error=…`. |
| `updateClassAction` | `classId`, name, period, room | Class ID, name, and period required; class must be active and owned. | Redirects to `/settings`; errors redirect to the edit page. |
| `archiveClassAction` | `classId` | Class must exist and be active. | Sets `archivedAt`; redirects to Settings. |
| `restoreClassAction` | `classId` | Class must exist and be archived. | Clears `archivedAt`; redirects to Settings. |
| `deleteClassAction` | `classId` | Class must exist and be owned. | Permanently deletes class data; redirects to Settings. |
| `selectClassAction` | `classId` | Class must be active and owned. | Stores the selection and revalidates the whole layout. No redirect. |

## Student actions

### `addStudentsAction`

Bound to `useActionState` and returns `StudentImportState`. Parses pasted text with `parseBulkStudents()` before writing; invalid rows produce per-line details. On success it reports added, joined, and skipped counts and revalidates Roster, Home, and Reports.

```
type StudentImportState = {
  ok: boolean;
  message: string;
  details?: string[]; // first 8 invalid lines
} | null;
```

### `updateStudentAction`

Bound to `useActionState` and returns `StudentEditState`. Requires first name, last name, and student ID. Duplicate IDs are rejected. On success it revalidates Roster, Home, Reports, and the student page, then redirects to the student profile.

### `removeStudentAction`

Removes a student from one class. If it was their last class, the student and their incidents are deleted. Redirects to `/roster`.

## Incident action

### `saveIncidentAction`

The most safety-critical action. It is bound to `useActionState` and returns `IncidentFormState` on failure; success redirects to `/home?saved=1`.

| Rule | Implementation |
| --- | --- |
| Session | `getCurrentTeacher()`; otherwise inline session message. |
| Required IDs | `classId` and `studentId` must be present. |
| Enrollment | `isStudentInClass()` must be true for this teacher. |
| Behavior selection | At least one behavior ID from the form. |
| Active vocabulary | Chosen IDs must still exist in `getBehaviors()`. |
| Note requirement | Any chosen behavior with `requiresNote`, or Other when `requireOtherNote` is on, requires a non-empty note. |
| Severity | Stored only when `showSeverity` is on and the value is `low`, `medium`, or `high`. |
| Snapshot | The store copies label, tone, and icon into the incident. |

```
type IncidentFormState = {
  ok: false;
  message: string;
} | null;
```

## Scan action

### `resolveScanAction`

Called from the client scanner and manual form. Returns a discriminated result:

```
type ScanResult =
  | { ok: true; href: string; name: string; classroom: string }
  | { ok: false; message: string };
```

- Accepts tokens, student IDs, legacy `ot://` codes, `/s/` links, and `?code=` links.
- Scopes the lookup to the current teacher and selects the student's class.
- Returns the profile href and a display name/class for the client to announce or navigate.

## Authentication actions

| Action | Behavior |
| --- | --- |
| `signInWithMicrosoft` | Calls `signIn("microsoft-entra-id", { redirectTo })` with a safe same-origin next path. |
| `signInDev` | Refuses to run unless `isDevAuthEnabled()`. Normalizes the account, clears the dev sign-out cookie, signs in without an Auth.js redirect, then redirects locally. |
| `signOutAction` | In development, sets a cookie that prevents automatic dev sign-in. Then signs out without an Auth.js redirect and returns to `/login`. |

Both login actions use a safe redirect helper that accepts only absolute same-origin paths. Values such as `//evil.example` fall back to `/home`.

## Revalidation map

| Change | Revalidated paths |
| --- | --- |
| Class create/edit/archive/restore/delete | `/` layout (all pages) |
| Class selection | `/` layout |
| Add/import students | `/roster`, `/home`, `/reports` |
| Update student | `/roster`, `/home`, `/reports`, `/student/[id]` |
| Remove student | `/roster`, `/home`, `/reports` |
| Save incident | `/home`, `/roster`, `/student/[id]` |
| Resolve scan | `/` layout (class selection may change) |

## Error handling patterns

- **Redirect flags** — forms that do not use action state redirect with a query flag such as `?error=missing`; the page renders a message.
- **Action state** — forms that need to preserve input return `{ ok: false, message }` and the client renders it inline.
- **Store errors** — friendly messages are thrown by the store for ownership and duplicate conflicts; unexpected errors are caught by the action and replaced with a generic retry message.
- **No silent writes** — actions verify session and ownership before any mutation.

## API routes

| Route | Method | Behavior |
| --- | --- | --- |
| `/api/auth/[...nextauth]` | GET, POST | Re-exports Auth.js handlers for sign-in, callbacks, session, and sign-out. |
| `/api/health` | GET | Force-dynamic. Pings the store; returns `{ ok: true, database: "up" }` or 503 with `"down"`. |

## Adding an action

1. **Add or reuse a store function**

    Keep database details out of the action; extend both backends when adding a new operation.

2. **Resolve the teacher first**

    Never trust a class, student, or teacher ID from the form without ownership checks.

3. **Validate all domain rules**

    Mirror any client-side checks on the server; client checks are only UX.

4. **Choose a result style**

    Redirect with a flag for simple forms, or return typed state for forms that should stay mounted.

5. **Revalidate precisely**

    Invalidate every route that displays the changed data; use layout revalidation only when class selection or navigation changes.
